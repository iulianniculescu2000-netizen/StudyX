use std::fs;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::paths::safe_id;

/// Input document for full-text search indexing.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchDocInput {
    pub doc_id: String,
    pub kind: String,
    pub title: String,
    pub body: String,
}

/// Full-text search result returned by `fts_search`.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct FtsSearchHit {
    pub doc_id: String,
    pub kind: String,
    pub title: String,
    pub snippet: String,
    pub rank: f64,
}

/// Change row returned by `get_changes_since` for incremental sync.
#[cfg_attr(not(test), allow(dead_code))]
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct KvChangeRow {
    pub profile_id: String,
    pub namespace: String,
    pub payload: String,
    pub updated_at: i64,
    pub deleted_at: Option<i64>,
}

/// Summary statistics for the local SQLite database.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct DbStats {
    pub namespaces_count: usize,
    pub search_docs_count: usize,
    pub db_size_bytes: u64,
    pub journal_mode: String,
}

/// Native SQLite storage and FTS5 search wrapper for StudyX.
pub struct StudyDb {
    conn: Connection,
}

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

/// Sanitize an arbitrary user query into safe double-quoted FTS5 prefix tokens.
fn sanitize_fts_query(query: &str) -> Option<String> {
    let mut tokens = Vec::new();
    let mut current = String::new();

    for ch in query.chars() {
        if ch.is_alphanumeric() {
            current.push(ch);
        } else if !current.is_empty() {
            tokens.push(format!("\"{}\"*", current));
            current.clear();
        }
    }
    if !current.is_empty() {
        tokens.push(format!("\"{}\"*", current));
    }

    if tokens.is_empty() {
        None
    } else {
        Some(tokens.join(" "))
    }
}

impl StudyDb {
    /// Open (or create) the SQLite database at `path` with WAL mode and schema initialized.
    pub fn open_at(path: &Path) -> Result<Self, String> {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let conn = Connection::open(path).map_err(|e| e.to_string())?;
        Self::init(conn)
    }

    /// Open an in-memory SQLite database (primarily for unit tests and fallback).
    pub fn open_in_memory() -> Result<Self, String> {
        let conn = Connection::open_in_memory().map_err(|e| e.to_string())?;
        Self::init(conn)
    }

    fn init(conn: Connection) -> Result<Self, String> {
        conn.execute_batch(
            "
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = NORMAL;
            PRAGMA foreign_keys = ON;
            PRAGMA busy_timeout = 5000;

            CREATE TABLE IF NOT EXISTS kv_namespaces (
                profile_id TEXT NOT NULL,
                namespace  TEXT NOT NULL,
                payload    TEXT NOT NULL,
                updated_at INTEGER NOT NULL,
                deleted_at INTEGER,
                PRIMARY KEY (profile_id, namespace)
            );

            CREATE VIRTUAL TABLE IF NOT EXISTS search_docs USING fts5(
                doc_id UNINDEXED,
                profile_id UNINDEXED,
                kind UNINDEXED,
                title,
                body,
                tokenize='unicode61 remove_diacritics 2'
            );

            CREATE TABLE IF NOT EXISTS sync_meta (
                key   TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE VIRTUAL TABLE IF NOT EXISTS book_pages_fts USING fts5(
                book_code UNINDEXED,
                page_num UNINDEXED,
                heading,
                body,
                tokenize='unicode61 remove_diacritics 2'
            );

            CREATE TABLE IF NOT EXISTS book_index_meta (
                book_code TEXT PRIMARY KEY,
                page_count INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS book_vectors (
                book_code TEXT NOT NULL,
                page_num INTEGER NOT NULL,
                model TEXT NOT NULL,
                dim INTEGER NOT NULL,
                vector BLOB NOT NULL,
                updated_at INTEGER NOT NULL,
                PRIMARY KEY (book_code, page_num, model)
            );
            ",
        )
        .map_err(|e| e.to_string())?;

        Ok(Self { conn })
    }

    pub(crate) fn conn(&self) -> &Connection {
        &self.conn
    }

    pub(crate) fn conn_mut(&mut self) -> &mut Connection {
        &mut self.conn
    }

    /// One-time lossless import of legacy `<user_data_dir>/profiles/<profile_id>/<namespace>.json` files.
    /// Legacy JSON files are never deleted.
    pub fn migrate_json_profiles(&self, user_data_dir: &Path) -> Result<usize, String> {
        let already_migrated: Option<String> = self
            .conn
            .query_row(
                "SELECT value FROM sync_meta WHERE key = 'migrated_from_json_v1'",
                [],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;

        if already_migrated.as_deref() == Some("1") {
            return Ok(0);
        }

        let mut imported = 0usize;
        let profiles_dir = user_data_dir.join("profiles");

        if profiles_dir.is_dir() {
            let now = now_ms();
            let profile_entries = fs::read_dir(&profiles_dir).map_err(|e| e.to_string())?;

            for profile_entry in profile_entries.flatten() {
                let profile_path = profile_entry.path();
                if !profile_path.is_dir() {
                    continue;
                }
                let Ok(raw_profile_id) = profile_entry.file_name().into_string() else {
                    continue;
                };
                let Some(profile_id) = safe_id(&raw_profile_id) else {
                    continue;
                };

                let Ok(ns_entries) = fs::read_dir(&profile_path) else {
                    continue;
                };

                for ns_entry in ns_entries.flatten() {
                    let ns_path = ns_entry.path();
                    if !ns_path.is_file() {
                        continue;
                    }
                    let Ok(file_name) = ns_entry.file_name().into_string() else {
                        continue;
                    };
                    if file_name.contains(".tmp") || file_name.contains(".corrupt-") {
                        continue;
                    }
                    let Some(raw_ns) = file_name.strip_suffix(".json") else {
                        continue;
                    };
                    let Some(namespace) = safe_id(raw_ns) else {
                        continue;
                    };
                    let Ok(content) = fs::read_to_string(&ns_path) else {
                        continue;
                    };
                    if serde_json::from_str::<serde_json::Value>(&content).is_err() {
                        continue;
                    }

                    let rows = self
                        .conn
                        .execute(
                            "INSERT OR IGNORE INTO kv_namespaces (profile_id, namespace, payload, updated_at, deleted_at)
                             VALUES (?1, ?2, ?3, ?4, NULL)",
                            params![profile_id, namespace, content, now],
                        )
                        .map_err(|e| e.to_string())?;
                    imported += rows;
                }
            }
        }

        self.conn
            .execute(
                "INSERT OR REPLACE INTO sync_meta (key, value) VALUES ('migrated_from_json_v1', '1')",
                [],
            )
            .map_err(|e| e.to_string())?;

        Ok(imported)
    }

    /// Upsert a serialized JSON namespace payload for a profile. Returns the `updated_at` timestamp in ms.
    pub fn save_namespace(
        &self,
        profile_id: &str,
        namespace: &str,
        payload: &str,
    ) -> Result<i64, String> {
        let updated_at = now_ms();
        self.conn
            .execute(
                "INSERT INTO kv_namespaces (profile_id, namespace, payload, updated_at, deleted_at)
                 VALUES (?1, ?2, ?3, ?4, NULL)
                 ON CONFLICT(profile_id, namespace) DO UPDATE SET
                     payload = excluded.payload,
                     updated_at = excluded.updated_at,
                     deleted_at = NULL",
                params![profile_id, namespace, payload, updated_at],
            )
            .map_err(|e| e.to_string())?;
        Ok(updated_at)
    }

    /// Load a non-deleted namespace payload for a profile.
    pub fn load_namespace(
        &self,
        profile_id: &str,
        namespace: &str,
    ) -> Result<Option<String>, String> {
        self.conn
            .query_row(
                "SELECT payload FROM kv_namespaces
                 WHERE profile_id = ?1 AND namespace = ?2 AND deleted_at IS NULL",
                params![profile_id, namespace],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())
    }

    /// Soft-delete all namespaces for `profile_id` and remove its indexed FTS documents.
    pub fn delete_profile(&self, profile_id: &str) -> Result<usize, String> {
        let now = now_ms();
        let affected = self
            .conn
            .execute(
                "UPDATE kv_namespaces
                 SET deleted_at = ?1, updated_at = ?1
                 WHERE profile_id = ?2 AND deleted_at IS NULL",
                params![now, profile_id],
            )
            .map_err(|e| e.to_string())?;

        self.conn
            .execute(
                "DELETE FROM search_docs WHERE profile_id = ?1",
                params![profile_id],
            )
            .map_err(|e| e.to_string())?;

        Ok(affected)
    }

    /// Upsert FTS5 documents for `profile_id` inside a single SQLite transaction.
    pub fn upsert_search_docs(
        &mut self,
        profile_id: &str,
        docs: &[SearchDocInput],
    ) -> Result<usize, String> {
        let tx = self.conn.transaction().map_err(|e| e.to_string())?;
        {
            let mut del_stmt = tx
                .prepare("DELETE FROM search_docs WHERE doc_id = ?1 AND profile_id = ?2")
                .map_err(|e| e.to_string())?;
            let mut ins_stmt = tx
                .prepare(
                    "INSERT INTO search_docs (doc_id, profile_id, kind, title, body)
                     VALUES (?1, ?2, ?3, ?4, ?5)",
                )
                .map_err(|e| e.to_string())?;

            for doc in docs {
                del_stmt
                    .execute(params![doc.doc_id, profile_id])
                    .map_err(|e| e.to_string())?;
                ins_stmt
                    .execute(params![doc.doc_id, profile_id, doc.kind, doc.title, doc.body])
                    .map_err(|e| e.to_string())?;
            }
        }
        tx.commit().map_err(|e| e.to_string())?;
        Ok(docs.len())
    }

    /// Search `search_docs` using FTS5 with sanitized tokens and BM25 ranking.
    pub fn fts_search(
        &self,
        profile_id: &str,
        query: &str,
        limit: usize,
    ) -> Result<Vec<FtsSearchHit>, String> {
        if limit == 0 {
            return Ok(Vec::new());
        }
        let Some(fts_query) = sanitize_fts_query(query) else {
            return Ok(Vec::new());
        };

        let clamped_limit = limit.min(200) as i64;
        let mut stmt = self
            .conn
            .prepare(
                "SELECT
                     doc_id,
                     kind,
                     title,
                     snippet(search_docs, 4, '<mark>', '</mark>', '...', 24) AS snippet,
                     bm25(search_docs) AS rank
                 FROM search_docs
                 WHERE profile_id = ?1 AND search_docs MATCH ?2
                 ORDER BY rank ASC
                 LIMIT ?3",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![profile_id, fts_query, clamped_limit], |row| {
                Ok(FtsSearchHit {
                    doc_id: row.get(0)?,
                    kind: row.get(1)?,
                    title: row.get(2)?,
                    snippet: row.get(3)?,
                    rank: row.get(4)?,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut hits = Vec::new();
        for row in rows {
            hits.push(row.map_err(|e| e.to_string())?);
        }
        Ok(hits)
    }

    /// Return all `kv_namespaces` rows updated strictly after `since_ms`.
    #[cfg_attr(not(test), allow(dead_code))]
    pub fn get_changes_since(&self, since_ms: i64) -> Result<Vec<KvChangeRow>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "SELECT profile_id, namespace, payload, updated_at, deleted_at
                 FROM kv_namespaces
                 WHERE updated_at > ?1
                 ORDER BY updated_at ASC",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![since_ms], |row| {
                Ok(KvChangeRow {
                    profile_id: row.get(0)?,
                    namespace: row.get(1)?,
                    payload: row.get(2)?,
                    updated_at: row.get(3)?,
                    deleted_at: row.get(4)?,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut changes = Vec::new();
        for row in rows {
            changes.push(row.map_err(|e| e.to_string())?);
        }
        Ok(changes)
    }

    /// Return basic counts, byte size, and journal mode for diagnostics.
    pub fn db_stats(&self) -> Result<DbStats, String> {
        let namespaces_count: i64 = self
            .conn
            .query_row(
                "SELECT COUNT(*) FROM kv_namespaces WHERE deleted_at IS NULL",
                [],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        let search_docs_count: i64 = self
            .conn
            .query_row("SELECT COUNT(*) FROM search_docs", [], |row| row.get(0))
            .map_err(|e| e.to_string())?;

        let page_count: i64 = self
            .conn
            .query_row("PRAGMA page_count", [], |row| row.get(0))
            .unwrap_or(0);
        let page_size: i64 = self
            .conn
            .query_row("PRAGMA page_size", [], |row| row.get(0))
            .unwrap_or(0);
        let journal_mode: String = self
            .conn
            .query_row("PRAGMA journal_mode", [], |row| row.get(0))
            .unwrap_or_else(|_| "unknown".to_string());

        Ok(DbStats {
            namespaces_count: namespaces_count.max(0) as usize,
            search_docs_count: search_docs_count.max(0) as usize,
            db_size_bytes: (page_count.max(0) as u64) * (page_size.max(0) as u64),
            journal_mode,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;
    use std::time::{Duration, SystemTime, UNIX_EPOCH};

    struct TempDirGuard(PathBuf);

    impl TempDirGuard {
        fn new(label: &str) -> Self {
            let nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0);
            let dir = std::env::temp_dir().join(format!(
                "studyx-db-{label}-{}-{nanos}",
                std::process::id()
            ));
            fs::create_dir_all(&dir).expect("create temp dir");
            Self(dir)
        }
    }

    impl Drop for TempDirGuard {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn wal_and_schema_init() {
        let dir = TempDirGuard::new("wal");
        let db_path = dir.0.join("studyx.db");
        let db = StudyDb::open_at(&db_path).expect("open_at should succeed");

        let stats = db.db_stats().expect("db_stats should succeed");
        assert_eq!(stats.journal_mode.to_lowercase(), "wal");
        assert_eq!(stats.namespaces_count, 0);
        assert_eq!(stats.search_docs_count, 0);
    }

    #[test]
    fn lossless_json_migration_preserves_legacy_files() {
        let dir = TempDirGuard::new("migrate");
        let profile_dir = dir.0.join("profiles").join("default");
        fs::create_dir_all(&profile_dir).expect("create profile dir");

        let valid_json = r#"{"cards":[{"id":1}]}"#;
        let valid_path = profile_dir.join("flashcards.json");
        let tmp_path = profile_dir.join("notes.json.tmp");
        let corrupt_backup_path = profile_dir.join("decks.json.corrupt-20260101");
        let invalid_json_path = profile_dir.join("broken.json");

        fs::write(&valid_path, valid_json).expect("write valid json");
        fs::write(&tmp_path, r#"{"temp":true}"#).expect("write tmp");
        fs::write(&corrupt_backup_path, r#"{"old":true}"#).expect("write corrupt");
        fs::write(&invalid_json_path, "{not valid json").expect("write invalid json");

        let db = StudyDb::open_in_memory().expect("open_in_memory");
        let imported = db
            .migrate_json_profiles(&dir.0)
            .expect("first migration should succeed");
        assert_eq!(imported, 1);

        let loaded = db
            .load_namespace("default", "flashcards")
            .expect("load_namespace")
            .expect("flashcards should be imported");
        assert_eq!(loaded, valid_json);

        assert!(db
            .load_namespace("default", "broken")
            .expect("load broken")
            .is_none());

        // Legacy files must remain untouched on disk.
        assert!(valid_path.exists());
        assert!(tmp_path.exists());
        assert!(corrupt_backup_path.exists());
        assert!(invalid_json_path.exists());

        // Second migration call must be a no-op.
        let second = db
            .migrate_json_profiles(&dir.0)
            .expect("second migration should succeed");
        assert_eq!(second, 0);
    }

    #[test]
    fn save_load_and_delete_profile_round_trip() {
        let db = StudyDb::open_in_memory().expect("open_in_memory");
        let payload = r#"{"theme":"dark"}"#;

        let ts = db
            .save_namespace("prof1", "settings", payload)
            .expect("save_namespace");
        assert!(ts > 0);

        let loaded = db
            .load_namespace("prof1", "settings")
            .expect("load_namespace");
        assert_eq!(loaded.as_deref(), Some(payload));

        let deleted = db.delete_profile("prof1").expect("delete_profile");
        assert_eq!(deleted, 1);

        let after_delete = db
            .load_namespace("prof1", "settings")
            .expect("load after delete");
        assert!(after_delete.is_none());
    }

    #[test]
    fn fts5_diacritic_insensitive_romanian_search() {
        let mut db = StudyDb::open_in_memory().expect("open_in_memory");
        let docs = vec![
            SearchDocInput {
                doc_id: "card-1".to_string(),
                kind: "flashcard".to_string(),
                title: "Cardiologie".to_string(),
                body: "Insuficiență cardiacă congestivă cu edeme periferice.".to_string(),
            },
            SearchDocInput {
                doc_id: "card-2".to_string(),
                kind: "flashcard".to_string(),
                title: "Pneumologie".to_string(),
                body: "Astm bronșic și bronhopneumopatie.".to_string(),
            },
        ];

        let count = db
            .upsert_search_docs("default", &docs)
            .expect("upsert_search_docs");
        assert_eq!(count, 2);

        // Diacritic-insensitive + punctuation-safe query.
        let hits = db
            .fts_search("default", "insuficienta (cardiaca)!", 10)
            .expect("fts_search should not fail on punctuation");
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].doc_id, "card-1");

        // Punctuation-only query returns empty without error.
        let empty = db
            .fts_search("default", "--- \" *** ()", 10)
            .expect("punctuation-only query should return empty");
        assert!(empty.is_empty());
    }

    #[test]
    fn get_changes_since_returns_newer_rows() {
        let db = StudyDb::open_in_memory().expect("open_in_memory");
        let ts1 = db
            .save_namespace("p1", "ns1", r#"{"v":1}"#)
            .expect("save ns1");

        std::thread::sleep(Duration::from_millis(5));

        let ts2 = db
            .save_namespace("p1", "ns2", r#"{"v":2}"#)
            .expect("save ns2");
        assert!(ts2 > ts1);

        let all = db.get_changes_since(0).expect("get_changes_since(0)");
        assert_eq!(all.len(), 2);

        let delta = db.get_changes_since(ts1).expect("get_changes_since(ts1)");
        assert_eq!(delta.len(), 1);
        assert_eq!(delta[0].namespace, "ns2");
        assert_eq!(delta[0].payload, r#"{"v":2}"#);
    }
}
