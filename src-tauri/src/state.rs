use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;
use tokio::sync::Mutex;

/// Shared application state managed by Tauri.
pub struct AppState {
    pub is_quitting: Arc<AtomicBool>,
    pub user_data_dir: PathBuf,
    pub bundled_books_dir: PathBuf,
    pub copilot_aborts: Mutex<HashMap<String, Arc<AtomicBool>>>,
    pub copilot_login_cancel: Arc<AtomicBool>,
    pub downloaded_update: Mutex<Option<(tauri_plugin_updater::Update, Vec<u8>)>>,
}

impl AppState {
    pub fn new(user_data_dir: PathBuf, bundled_books_dir: PathBuf) -> Self {
        Self {
            is_quitting: Arc::new(AtomicBool::new(false)),
            user_data_dir,
            bundled_books_dir,
            copilot_aborts: Mutex::new(HashMap::new()),
            copilot_login_cancel: Arc::new(AtomicBool::new(false)),
            downloaded_update: Mutex::new(None),
        }
    }
}
