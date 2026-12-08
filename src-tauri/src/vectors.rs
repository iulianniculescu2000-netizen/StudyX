use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::params;
use serde::{Deserialize, Serialize};

use crate::db::StudyDb;
use crate::search;

const LOCAL_EMBED_DIM: usize = 256;
const RRF_K: f64 = 60.0;

/// Input vector or text entry for `upsert_book_vectors`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VectorEntryInput {
    pub page_num: i64,
    pub vector: Option<Vec<f32>>,
    pub text: Option<String>,
}

/// Combined BM25 + cosine similarity hit fused via Reciprocal Rank Fusion.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct HybridSearchHit {
    pub book_code: String,
    pub page_num: i64,
    pub heading: String,
    pub snippet: String,
    pub score: f64,
    pub bm25_rank: Option<usize>,
    pub vector_rank: Option<usize>,
}

/// Summary of stored book vectors and distinct embedding models.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct VectorStatus {
    pub total_vectors: i64,
    pub models: Vec<String>,
}

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

fn fold_romanian_char(ch: char) -> char {
    match ch {
        'ă' | 'Ă' | 'â' | 'Â' => 'a',
        'î' | 'Î' => 'i',
        'ș' | 'Ș' | 'ş' | 'Ş' => 's',
        'ț' | 'Ț' | 'ţ' | 'Ţ' => 't',
        other => other,
    }
}

fn fold_and_normalize(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for ch in text.chars() {
        let folded = fold_romanian_char(ch);
        for lower in folded.to_lowercase() {
            out.push(lower);
        }
    }
    out
}

fn fnv1a_hash(bytes: &[u8]) -> u64 {
    let mut hash: u64 = 0xcbf29ce484222325;
    for &b in bytes {
        hash ^= b as u64;
        hash = hash.wrapping_mul(0x100000001b3);
    }
    hash
}

/// Compute a deterministic 256-dim L2-normalized local embedding with Romanian diacritic folding,
/// word tokens, and character 3-grams hashed via FNV-1a.
pub fn embed_local_256(text: &str) -> Vec<f32> {
    let normalized = fold_and_normalize(text);
    let mut vec = vec![0.0f32; LOCAL_EMBED_DIM];

    let mut tokens = Vec::new();
    let mut current = String::new();
    for ch in normalized.chars() {
        if ch.is_alphanumeric() {
            current.push(ch);
        } else if !current.is_empty() {
            tokens.push(std::mem::take(&mut current));
        }
    }
    if !current.is_empty() {
        tokens.push(current);
    }

    for token in &tokens {
        if token.chars().count() >= 2 {
            let idx = (fnv1a_hash(token.as_bytes()) as usize) % LOCAL_EMBED_DIM;
            vec[idx] += 2.0;
        }
        let chars: Vec<char> = token.chars().collect();
        if chars.len() >= 3 {
            for win in chars.windows(3) {
                let trigram: String = win.iter().collect();
                let idx = (fnv1a_hash(trigram.as_bytes()) as usize) % LOCAL_EMBED_DIM;
                vec[idx] += 1.0;
            }
        }
    }

    let norm_sq: f32 = vec.iter().map(|v| v * v).sum();
    if norm_sq > 0.0 {
        let inv_norm = 1.0 / norm_sq.sqrt();
        for v in &mut vec {
            *v *= inv_norm;
        }
    }

    vec
}

/// Encode an `f32` slice as little-endian bytes for SQLite BLOB storage.
pub fn encode_f32_blob(vec: &[f32]) -> Vec<u8> {
    let mut bytes = Vec::with_capacity(vec.len() * 4);
    for &v in vec {
        bytes.extend_from_slice(&v.to_le_bytes());
    }
    bytes
}

/// Decode a little-endian SQLite BLOB back into `Vec<f32>`.
pub fn decode_f32_blob(bytes: &[u8]) -> Vec<f32> {
    bytes
        .chunks_exact(4)
        .map(|chunk| f32::from_le_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]))
        .collect()
}

/// Compute cosine similarity between two equal-length vectors. Returns `0.0` for mismatched or zero vectors.
pub fn cosine_similarity(a: &[f32], b: &[f32]) -> f32 {
    if a.len() != b.len() || a.is_empty() {
        return 0.0;
    }
    let mut dot = 0.0f32;
    let mut norm_a = 0.0f32;
    let mut norm_b = 0.0f32;
    for (&x, &y) in a.iter().zip(b.iter()) {
        dot += x * y;
        norm_a += x * x;
        norm_b += y * y;
    }
    let denom = norm_a.sqrt() * norm_b.sqrt();
    if denom == 0.0 {
        0.0
    } else {
        dot / denom
    }
}

/// Upsert vector embeddings for a book's pages into `book_vectors`.
/// If `entry.vector` is `None` and `entry.text` is `Some`, computes `embed_local_256(text)`.
pub fn upsert_book_vectors(
    db: &mut StudyDb,
    book_code: &str,
    model: &str,
    entries: &[VectorEntryInput],
) -> Result<usize, String> {
    let now = now_ms();
    let tx = db.conn_mut().transaction().map_err(|e| e.to_string())?;
    let mut count = 0usize;

    {
        let mut stmt = tx
            .prepare(
                "INSERT INTO book_vectors (book_code, page_num, model, dim, vector, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                 ON CONFLICT(book_code, page_num, model) DO UPDATE SET
                     dim = excluded.dim,
                     vector = excluded.vector,
                     updated_at = excluded.updated_at",
            )
            .map_err(|e| e.to_string())?;

        for entry in entries {
            let computed;
            let vec_slice: &[f32] = match (&entry.vector, &entry.text) {
                (Some(v), _) if !v.is_empty() => v.as_slice(),
                (_, Some(t)) => {
                    computed = embed_local_256(t);
                    computed.as_slice()
                }
                _ => continue,
            };

            let blob = encode_f32_blob(vec_slice);
            stmt.execute(params![
                book_code,
                entry.page_num,
                model,
                vec_slice.len() as i64,
                blob,
                now
            ])
            .map_err(|e| e.to_string())?;
            count += 1;
        }
    }

    tx.commit().map_err(|e| e.to_string())?;
    Ok(count)
}

fn fetch_page_preview(db: &StudyDb, book_code: &str, page_num: i64) -> (String, String) {
    db.conn()
        .query_row(
            "SELECT heading, substr(body, 1, 200)
             FROM book_pages_fts
             WHERE book_code = ?1 AND CAST(page_num AS INTEGER) = ?2
             LIMIT 1",
            params![book_code, page_num],
            |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?)),
        )
        .unwrap_or_default()
}

/// Hybrid search combining FTS5 BM25 (`search::search_books`) and cosine vector similarity
/// using Reciprocal Rank Fusion (`1.0 / (60.0 + rank as f64)`).
pub fn hybrid_search_books(
    db: &StudyDb,
    query: &str,
    query_vector: Option<&[f32]>,
    book_code: Option<&str>,
    model: &str,
    limit: usize,
) -> Result<Vec<HybridSearchHit>, String> {
    let clamped_limit = limit.clamp(1, 50);
    let candidate_limit = (clamped_limit * 2).min(50);
    let normalized_book = book_code.map(str::trim).filter(|s| !s.is_empty());

    let bm25_hits = search::search_books(db, query, normalized_book, candidate_limit)?;

    let computed_query_vec;
    let q_vec: Option<&[f32]> = match query_vector {
        Some(v) if !v.is_empty() => Some(v),
        _ if !query.trim().is_empty() => {
            computed_query_vec = embed_local_256(query);
            Some(computed_query_vec.as_slice())
        }
        _ => None,
    };

    let mut vec_candidates: Vec<(String, i64, f32)> = Vec::new();
    if let Some(qv) = q_vec {
        if let Some(code) = normalized_book {
            let mut stmt = db
                .conn()
                .prepare(
                    "SELECT book_code, page_num, vector
                     FROM book_vectors
                     WHERE model = ?1 AND book_code = ?2",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![model, code], |row| {
                    Ok((
                        row.get::<_, String>(0)?,
                        row.get::<_, i64>(1)?,
                        row.get::<_, Vec<u8>>(2)?,
                    ))
                })
                .map_err(|e| e.to_string())?;

            for row in rows {
                let (b_code, p_num, blob) = row.map_err(|e| e.to_string())?;
                let decoded = decode_f32_blob(&blob);
                let sim = cosine_similarity(qv, &decoded);
                if sim > 0.0 {
                    vec_candidates.push((b_code, p_num, sim));
                }
            }
        } else {
            let mut stmt = db
                .conn()
                .prepare(
                    "SELECT book_code, page_num, vector
                     FROM book_vectors
                     WHERE model = ?1",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![model], |row| {
                    Ok((
                        row.get::<_, String>(0)?,
                        row.get::<_, i64>(1)?,
                        row.get::<_, Vec<u8>>(2)?,
                    ))
                })
                .map_err(|e| e.to_string())?;

            for row in rows {
                let (b_code, p_num, blob) = row.map_err(|e| e.to_string())?;
                let decoded = decode_f32_blob(&blob);
                let sim = cosine_similarity(qv, &decoded);
                if sim > 0.0 {
                    vec_candidates.push((b_code, p_num, sim));
                }
            }
        }

        vec_candidates.sort_by(|a, b| b.2.total_cmp(&a.2).then_with(|| a.1.cmp(&b.1)));
        vec_candidates.truncate(candidate_limit);
    }

    let mut fused: HashMap<(String, i64), HybridSearchHit> = HashMap::new();

    for (idx, hit) in bm25_hits.into_iter().enumerate() {
        let rank = idx + 1;
        let rrf = 1.0 / (RRF_K + rank as f64);
        let key = (hit.book_code.clone(), hit.page_num);
        fused
            .entry(key)
            .and_modify(|existing| {
                existing.score += rrf;
                existing.bm25_rank = Some(rank);
            })
            .or_insert(HybridSearchHit {
                book_code: hit.book_code,
                page_num: hit.page_num,
                heading: hit.heading,
                snippet: hit.snippet,
                score: rrf,
                bm25_rank: Some(rank),
                vector_rank: None,
            });
    }

    for (idx, (b_code, p_num, _sim)) in vec_candidates.into_iter().enumerate() {
        let rank = idx + 1;
        let rrf = 1.0 / (RRF_K + rank as f64);
        let key = (b_code.clone(), p_num);
        if let Some(existing) = fused.get_mut(&key) {
            existing.score += rrf;
            existing.vector_rank = Some(rank);
        } else {
            let (heading, snippet) = fetch_page_preview(db, &b_code, p_num);
            fused.insert(
                key,
                HybridSearchHit {
                    book_code: b_code,
                    page_num: p_num,
                    heading,
                    snippet,
                    score: rrf,
                    bm25_rank: None,
                    vector_rank: Some(rank),
                },
            );
        }
    }

    let mut results: Vec<HybridSearchHit> = fused.into_values().collect();
    results.sort_by(|a, b| {
        b.score
            .total_cmp(&a.score)
            .then_with(|| a.book_code.cmp(&b.book_code))
            .then_with(|| a.page_num.cmp(&b.page_num))
    });
    results.truncate(clamped_limit);
    Ok(results)
}

/// Return total stored vector count and distinct model identifiers.
pub fn get_vector_status(db: &StudyDb) -> Result<VectorStatus, String> {
    let total_vectors: i64 = db
        .conn()
        .query_row("SELECT COUNT(*) FROM book_vectors", [], |row| row.get(0))
        .map_err(|e| e.to_string())?;

    let mut stmt = db
        .conn()
        .prepare("SELECT DISTINCT model FROM book_vectors ORDER BY model ASC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(|e| e.to_string())?;

    let mut models = Vec::new();
    for row in rows {
        models.push(row.map_err(|e| e.to_string())?);
    }

    Ok(VectorStatus {
        total_vectors,
        models,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::search::{index_book_pages, BookPageInput};

    #[test]
    fn l2_norm_and_cosine_similarity() {
        let vec = embed_local_256("Fibrilatie atriala paroxistica");
        assert_eq!(vec.len(), 256);
        let norm: f32 = vec.iter().map(|v| v * v).sum::<f32>().sqrt();
        assert!((norm - 1.0).abs() < 1e-4, "expected unit norm, got {norm}");

        let self_sim = cosine_similarity(&vec, &vec);
        assert!((self_sim - 1.0).abs() < 1e-4);

        let ortho_a = vec![1.0, 0.0, 0.0];
        let ortho_b = vec![0.0, 1.0, 0.0];
        assert!((cosine_similarity(&ortho_a, &ortho_b) - 0.0).abs() < 1e-6);
    }

    #[test]
    fn blob_round_trip_preserves_floats() {
        let original = vec![0.125f32, -1.5, 3.25, 0.0, 42.75];
        let blob = encode_f32_blob(&original);
        assert_eq!(blob.len(), original.len() * 4);
        let decoded = decode_f32_blob(&blob);
        assert_eq!(decoded, original);
    }

    #[test]
    fn romanian_diacritic_folded_embed_similarity() {
        let with_diacritics = embed_local_256("Insuficiență cardiacă congestivă și edeme");
        let without_diacritics = embed_local_256("insuficienta cardiaca congestiva si edeme");
        let sim = cosine_similarity(&with_diacritics, &without_diacritics);
        assert!(
            sim > 0.99,
            "expected diacritic-folded similarity > 0.99, got {sim}"
        );

        let unrelated = embed_local_256("fractura de femur tratament ortopedic");
        let low_sim = cosine_similarity(&with_diacritics, &unrelated);
        assert!(
            sim > low_sim + 0.3,
            "expected related sim ({sim}) >> unrelated sim ({low_sim})"
        );
    }

    #[test]
    fn hybrid_bm25_and_vector_rrf_ranking() {
        let mut db = StudyDb::open_in_memory().expect("open in-memory db");
        let pages = vec![
            BookPageInput {
                page_num: 10,
                heading: "Cardiologie".to_string(),
                body: "Insuficienta cardiaca congestiva si tratament diuretic.".to_string(),
            },
            BookPageInput {
                page_num: 20,
                heading: "Pneumologie".to_string(),
                body: "Astm bronsic si bronhodilatatoare inhalatorii.".to_string(),
            },
            BookPageInput {
                page_num: 30,
                heading: "Nefrologie".to_string(),
                body: "Boala renala cronica si dializa.".to_string(),
            },
        ];
        index_book_pages(&mut db, "K", &pages).unwrap();

        let vec_entries: Vec<VectorEntryInput> = pages
            .iter()
            .map(|p| VectorEntryInput {
                page_num: p.page_num,
                vector: None,
                text: Some(format!("{} {}", p.heading, p.body)),
            })
            .collect();
        let upserted = upsert_book_vectors(&mut db, "K", "local-256", &vec_entries).unwrap();
        assert_eq!(upserted, 3);

        let status = get_vector_status(&db).unwrap();
        assert_eq!(status.total_vectors, 3);
        assert_eq!(status.models, vec!["local-256".to_string()]);

        let hits = hybrid_search_books(
            &db,
            "insuficienta cardiaca",
            None,
            Some("K"),
            "local-256",
            5,
        )
        .unwrap();

        assert!(!hits.is_empty());
        assert_eq!(hits[0].page_num, 10);
        assert!(hits[0].bm25_rank.is_some());
        assert!(hits[0].vector_rank.is_some());
        assert!(hits[0].score > 0.0);
    }
}
