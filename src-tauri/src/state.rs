use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;
use tokio::sync::Mutex;

use crate::db::StudyDb;

/// Shared application state managed by Tauri.
pub struct AppState {
    pub is_quitting: Arc<AtomicBool>,
    pub user_data_dir: PathBuf,
    pub bundled_books_dir: PathBuf,
    pub db: std::sync::Mutex<StudyDb>,
    pub copilot_aborts: Mutex<HashMap<String, Arc<AtomicBool>>>,
    pub copilot_login_cancel: Arc<AtomicBool>,
    pub downloaded_update: Mutex<Option<(tauri_plugin_updater::Update, Vec<u8>)>>,
}

impl AppState {
    pub fn new(user_data_dir: PathBuf, bundled_books_dir: PathBuf) -> Self {
        let db_path = user_data_dir.join("studyx.db");
        let db = StudyDb::open_at(&db_path).unwrap_or_else(|err| {
            eprintln!(
                "[StudyDb] Failed to open {} ({}), falling back to in-memory DB",
                db_path.display(),
                err
            );
            StudyDb::open_in_memory().expect("in-memory SQLite initialization failed")
        });

        Self {
            is_quitting: Arc::new(AtomicBool::new(false)),
            user_data_dir,
            bundled_books_dir,
            db: std::sync::Mutex::new(db),
            copilot_aborts: Mutex::new(HashMap::new()),
            copilot_login_cancel: Arc::new(AtomicBool::new(false)),
            downloaded_update: Mutex::new(None),
        }
    }
}
