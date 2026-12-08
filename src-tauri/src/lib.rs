mod commands;
mod db;
mod paths;
mod pdf_engine;
mod search;
mod state;
mod vectors;
mod vibrancy;
mod window_state;

use std::path::PathBuf;
use std::sync::atomic::Ordering;
use std::time::Duration;
use tauri::{Emitter, Manager, WindowEvent};

use state::AppState;

fn resolve_bundled_books_dir(app: &tauri::App) -> PathBuf {
    if let Ok(res_dir) = app.path().resource_dir() {
        let direct = res_dir.join("books");
        if direct.is_dir() {
            return direct;
        }
        let up_build = res_dir.join("_up_").join("build").join("books");
        if up_build.is_dir() {
            return up_build;
        }
    }
    let dev_build = PathBuf::from("..").join("build").join("books");
    if dev_build.is_dir() {
        return dev_build;
    }
    PathBuf::from("build").join("books")
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let user_data_dir = paths::user_data_dir();
            let bundled_books_dir = resolve_bundled_books_dir(app);
            let app_state = AppState::new(user_data_dir.clone(), bundled_books_dir);
            if let Ok(db) = app_state.db.lock() {
                if let Err(err) = db.migrate_json_profiles(&user_data_dir) {
                    eprintln!("[StudyDb] JSON migration error: {err}");
                }
            }
            app.manage(app_state);

            if let Some(window) = app.get_webview_window("main") {
                vibrancy::apply_theme_vibrancy(&window, true);
                window_state::restore_window_state(&window, &user_data_dir);
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            match event {
                WindowEvent::Moved(_) | WindowEvent::Resized(_) => {
                    if window.label() == "main" {
                        let state = window.state::<AppState>();
                        window_state::save_window_state(window, &state.user_data_dir);
                    }
                }
                WindowEvent::CloseRequested { api, .. } => {
                    let state = window.state::<AppState>();
                    if window.label() == "main" {
                        window_state::save_window_state(window, &state.user_data_dir);
                    }
                    if !state.is_quitting.load(Ordering::SeqCst) {
                        api.prevent_close();
                        let _ = window.emit("app:request-close", ());

                        let win = window.clone();
                        let is_quitting = state.is_quitting.clone();
                        tauri::async_runtime::spawn(async move {
                            tokio::time::sleep(Duration::from_secs(8)).await;
                            if !is_quitting.swap(true, Ordering::SeqCst) {
                                let _ = win.destroy();
                            }
                        });
                    }
                }
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            // Window & System
            commands::window::set_zoom_factor,
            commands::window::set_theme,
            commands::window::set_content_protection,
            commands::window::app_ready,
            commands::window::destroy_window,
            commands::window::notify_show,
            // Storage & Backup
            commands::storage::storage_save,
            commands::storage::storage_load,
            commands::storage::storage_delete_profile,
            commands::storage::auto_backup,
            commands::storage::hard_reset,
            commands::storage::db_fts_upsert,
            commands::storage::db_fts_search,
            commands::storage::db_stats,
            // Book Search
            commands::search::book_search_index_pages,
            commands::search::book_search_query,
            commands::search::book_search_status,
            commands::search::book_vector_upsert,
            commands::search::book_hybrid_search,
            commands::search::book_vector_status,
            // PDF Engine
            commands::pdf::pdf_inspect_path,
            commands::pdf::pdf_extract_pages,
            // Dialogs
            commands::dialogs::open_json_files,
            commands::dialogs::open_image_file,
            commands::dialogs::save_file,
            commands::dialogs::save_csv_file,
            // Organizare
            commands::organizare::organizare_pick_root,
            commands::organizare::organizare_open,
            commands::organizare::organizare_read_pdf,
            commands::organizare::organizare_list_pdfs,
            commands::organizare::organizare_resolve_root,
            commands::organizare::organizare_detect_root,
            commands::organizare::organizare_root_get,
            commands::organizare::organizare_root_set,
            // Documents
            commands::documents::open_docx_file,
            commands::documents::read_docx_path,
            commands::documents::open_pdf_file,
            commands::documents::read_pdf_path,
            commands::documents::read_pdf_buffer,
            commands::documents::read_ocr_path,
            // Copilot
            commands::copilot::copilot_status,
            commands::copilot::copilot_stream,
            commands::copilot::copilot_abort,
            commands::copilot::copilot_switch_account,
            commands::copilot::copilot_login_start,
            commands::copilot::copilot_login_cancel,
            commands::copilot::copilot_login_open_page,
            commands::copilot::copilot_disconnect,
            // Updater
            commands::updater::updater_check,
            commands::updater::updater_download,
            commands::updater::updater_restart,
            commands::updater::updater_install_downloaded,
            commands::updater::updater_get_version,
        ])
        .run(tauri::generate_context!())
        .expect("error while running StudyX");
}
