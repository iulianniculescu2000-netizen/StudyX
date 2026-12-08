use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};

use crate::db::StudyDb;

/// Input page payload for native FTS5 book indexing.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BookPageInput {
    pub page_num: i64,
    pub heading: String,
    pub body: String,
}

/// Ranked FTS5/BM25 search hit within indexed medical books.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BookSearchHit {
    pub book_code: String,
    pub page_num: i64,
    pub heading: String,
    pub snippet: String,
    pub score: f64,
}

/// Per-book index metadata entry.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BookIndexEntry {
    pub book_code: String,
    pub page_count: i64,
    pub updated_at: i64,
}

/// Summary of all indexed books and total indexed page count.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BookSearchStatus {
    pub books: Vec<BookIndexEntry>,
    pub total_pages: i64,
}

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

/// Extract up to 12 alphanumeric tokens (length >= 2) formatted as quoted FTS5 prefix terms.
fn tokenize_fts_query(query: &str) -> Vec<String> {
    let mut tokens = Vec::new();
    let mut current = String::new();

    for ch in query.chars() {
        if ch.is_alphanumeric() {
            current.push(ch);
        } else if !current.is_empty() {
            if current.chars().count() >= 2 {
                tokens.push(format!("\"{}\"*", current));
                if tokens.len() >= 12 {
                    return tokens;
                }
            }
            current.clear();
        }
    }

    if !current.is_empty() && current.chars().count() >= 2 && tokens.len() < 12 {
        tokens.push(format!("\"{}\"*", current));
    }

    tokens
}

fn map_search_hit(row: &rusqlite::Row<'_>) -> rusqlite::Result<BookSearchHit> {
    let raw_bm25: f64 = row.get(4)?;
    Ok(BookSearchHit {
        book_code: row.get(0)?,
        page_num: row.get(1)?,
        heading: row.get(2)?,
        snippet: row.get(3)?,
        score: -raw_bm25,
    })
}

fn run_fts_query(
    conn: &Connection,
    fts_query: &str,
    book_code: Option<&str>,
    limit: i64,
) -> Result<Vec<BookSearchHit>, String> {
    let mut hits = Vec::new();

    if let Some(code) = book_code {
        let mut stmt = conn
            .prepare(
                "SELECT book_code, CAST(page_num AS INTEGER), heading,
                        snippet(book_pages_fts, 3, '', '', '…', 24) AS snippet,
                        bm25(book_pages_fts, 0.0, 0.0, 3.0, 1.0) AS raw_score
                 FROM book_pages_fts
                 WHERE book_pages_fts MATCH ?1 AND book_code = ?2
                 ORDER BY raw_score ASC
                 LIMIT ?3",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![fts_query, code, limit], map_search_hit)
            .map_err(|e| e.to_string())?;
        for row in rows {
            hits.push(row.map_err(|e| e.to_string())?);
        }
    } else {
        let mut stmt = conn
            .prepare(
                "SELECT book_code, CAST(page_num AS INTEGER), heading,
                        snippet(book_pages_fts, 3, '', '', '…', 24) AS snippet,
                        bm25(book_pages_fts, 0.0, 0.0, 3.0, 1.0) AS raw_score
                 FROM book_pages_fts
                 WHERE book_pages_fts MATCH ?1
                 ORDER BY raw_score ASC
                 LIMIT ?2",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![fts_query, limit], map_search_hit)
            .map_err(|e| e.to_string())?;
        for row in rows {
            hits.push(row.map_err(|e| e.to_string())?);
        }
    }

    Ok(hits)
}

/// Replace-index all pages for `book_code` inside a single SQLite transaction.
pub fn index_book_pages(
    db: &mut StudyDb,
    book_code: &str,
    pages: &[BookPageInput],
) -> Result<usize, String> {
    let tx = db.conn_mut().transaction().map_err(|e| e.to_string())?;

    tx.execute(
        "DELETE FROM book_pages_fts WHERE book_code = ?1",
        params![book_code],
    )
    .map_err(|e| e.to_string())?;

    {
        let mut stmt = tx
            .prepare(
                "INSERT INTO book_pages_fts (book_code, page_num, heading, body)
                 VALUES (?1, ?2, ?3, ?4)",
            )
            .map_err(|e| e.to_string())?;

        for page in pages {
            stmt.execute(params![book_code, page.page_num, &page.heading, &page.body])
                .map_err(|e| e.to_string())?;
        }
    }

    tx.execute(
        "INSERT INTO book_index_meta (book_code, page_count, updated_at)
         VALUES (?1, ?2, ?3)
         ON CONFLICT(book_code) DO UPDATE SET
             page_count = excluded.page_count,
             updated_at = excluded.updated_at",
        params![book_code, pages.len() as i64, now_ms()],
    )
    .map_err(|e| e.to_string())?;

    tx.commit().map_err(|e| e.to_string())?;
    Ok(pages.len())
}

/// Search indexed book pages using FTS5 BM25 ranking with heading 3x boost and OR fallback.
pub fn search_books(
    db: &StudyDb,
    query: &str,
    book_code: Option<&str>,
    limit: usize,
) -> Result<Vec<BookSearchHit>, String> {
    let tokens = tokenize_fts_query(query);
    if tokens.is_empty() {
        return Ok(Vec::new());
    }

    let clamped_limit = limit.clamp(1, 50) as i64;
    let normalized_book = book_code.map(str::trim).filter(|s| !s.is_empty());

    let and_query = tokens.join(" AND ");
    let hits = run_fts_query(db.conn(), &and_query, normalized_book, clamped_limit)?;

    if hits.is_empty() && tokens.len() >= 2 {
        let or_query = tokens.join(" OR ");
        return run_fts_query(db.conn(), &or_query, normalized_book, clamped_limit);
    }

    Ok(hits)
}

/// Return per-book page counts and total indexed pages from `book_index_meta`.
pub fn get_book_search_status(db: &StudyDb) -> Result<BookSearchStatus, String> {
    let mut stmt = db
        .conn()
        .prepare(
            "SELECT book_code, page_count, updated_at
             FROM book_index_meta
             ORDER BY book_code ASC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(BookIndexEntry {
                book_code: row.get(0)?,
                page_count: row.get(1)?,
                updated_at: row.get(2)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut books = Vec::new();
    let mut total_pages = 0i64;
    for row in rows {
        let entry = row.map_err(|e| e.to_string())?;
        total_pages += entry.page_count;
        books.push(entry);
    }

    Ok(BookSearchStatus { books, total_pages })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn page(page_num: i64, heading: &str, body: &str) -> BookPageInput {
        BookPageInput {
            page_num,
            heading: heading.to_string(),
            body: body.to_string(),
        }
    }

    #[test]
    fn bulk_index_and_status() {
        let mut db = StudyDb::open_in_memory().expect("open in-memory db");

        let k_pages = vec![
            page(1, "Introducere", "Cardiologie clinica"),
            page(2, "Aritmii", "Fibrilatie atriala"),
            page(3, "Valvulopatii", "Stenoza aortica"),
        ];
        let l_pages = vec![
            page(10, "Pneumologie", "Astm bronsic"),
            page(11, "Nefrologie", "Boala renala cronica"),
        ];

        assert_eq!(index_book_pages(&mut db, "K", &k_pages).unwrap(), 3);
        assert_eq!(index_book_pages(&mut db, "L", &l_pages).unwrap(), 2);

        let status = get_book_search_status(&db).unwrap();
        assert_eq!(status.total_pages, 5);
        assert_eq!(status.books.len(), 2);
        assert_eq!(status.books[0].book_code, "K");
        assert_eq!(status.books[0].page_count, 3);
        assert_eq!(status.books[1].book_code, "L");
        assert_eq!(status.books[1].page_count, 2);

        // Re-indexing replaces old pages for the same book without duplicates.
        let k_updated = vec![page(1, "Capitol nou", "Hipertensiune arteriala")];
        assert_eq!(index_book_pages(&mut db, "K", &k_updated).unwrap(), 1);
        let status_after = get_book_search_status(&db).unwrap();
        assert_eq!(status_after.total_pages, 3);
        assert_eq!(status_after.books[0].page_count, 1);
    }

    #[test]
    fn diacritic_insensitive_romanian_medical_search() {
        let mut db = StudyDb::open_in_memory().expect("open in-memory db");
        let pages = vec![page(
            42,
            "Insuficiență cardiacă congestivă",
            "Dispnee paroxistică nocturnă și edeme periferice.",
        )];
        index_book_pages(&mut db, "K", &pages).unwrap();

        let hits = search_books(&db, "insuficienta cardiaca", None, 10).unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].book_code, "K");
        assert_eq!(hits[0].page_num, 42);
        assert!(hits[0].score > 0.0);
    }

    #[test]
    fn book_filter_excludes_other_books() {
        let mut db = StudyDb::open_in_memory().expect("open in-memory db");
        index_book_pages(
            &mut db,
            "K",
            &[page(5, "Cardiologie", "Tratamentul emboliei pulmonare")],
        )
        .unwrap();
        index_book_pages(
            &mut db,
            "L",
            &[page(6, "Pneumologie", "Diagnosticul emboliei pulmonare")],
        )
        .unwrap();
        index_book_pages(
            &mut db,
            "S",
            &[page(7, "Chirurgie", "Profilaxia emboliei pulmonare")],
        )
        .unwrap();

        let filtered = search_books(&db, "emboliei pulmonare", Some("K"), 10).unwrap();
        assert_eq!(filtered.len(), 1);
        assert_eq!(filtered[0].book_code, "K");
        assert_eq!(filtered[0].page_num, 5);
    }

    #[test]
    fn heading_boost_bm25_ranking() {
        let mut db = StudyDb::open_in_memory().expect("open in-memory db");
        let pages = vec![
            page(
                10,
                "Generalitati metabolice",
                "Pacientul poate prezenta cetoacidoza in evolutie, cetoacidoza severa.",
            ),
            page(
                20,
                "Cetoacidoza diabetica",
                "Protocol terapeutic de reechilibrare hidroelectrolitica.",
            ),
        ];
        index_book_pages(&mut db, "K", &pages).unwrap();

        let hits = search_books(&db, "cetoacidoza", Some("K"), 10).unwrap();
        assert_eq!(hits.len(), 2);
        assert_eq!(hits[0].page_num, 20);
        assert_eq!(hits[1].page_num, 10);
        assert!(hits[0].score > hits[1].score);
    }

    #[test]
    fn punctuation_sanitization_and_or_fallback() {
        let mut db = StudyDb::open_in_memory().expect("open in-memory db");
        let pages = vec![page(
            15,
            "Diabet zaharat",
            "Controlul glicemic previne complicatiile microvasculare.",
        )];
        index_book_pages(&mut db, "K", &pages).unwrap();

        // Contains FTS5 operators/punctuation and one non-matching token -> AND finds 0, OR fallback finds page 15.
        let hits = search_books(
            &db,
            "\"diabet\"! (OR) * NOT ^ : ; termen_inexistent_xyz",
            None,
            10,
        )
        .unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].page_num, 15);
    }
}
