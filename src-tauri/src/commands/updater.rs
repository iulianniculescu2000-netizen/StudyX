use std::sync::atomic::Ordering;
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_updater::UpdaterExt;

use crate::state::AppState;

#[tauri::command]
pub async fn updater_check(app: AppHandle) -> Result<Value, String> {
    let updater = match app.updater() {
        Ok(u) => u,
        Err(e) => {
            return Ok(json!({
                "ok": false,
                "available": false,
                "error": e.to_string()
            }));
        }
    };

    match updater.check().await {
        Ok(Some(update)) => Ok(json!({
            "ok": true,
            "available": true,
            "version": update.version,
            "currentVersion": update.current_version,
            "notes": update.body
        })),
        Ok(None) => Ok(json!({
            "ok": true,
            "available": false,
            "version": app.package_info().version.to_string()
        })),
        Err(e) => Ok(json!({
            "ok": false,
            "available": false,
            "error": e.to_string()
        })),
    }
}

#[tauri::command]
pub async fn updater_download(
    app: AppHandle,
    state: State<'_, AppState>,
    _manifest: Option<Value>,
) -> Result<Value, String> {
    let updater = match app.updater() {
        Ok(u) => u,
        Err(e) => return Ok(json!({ "ok": false, "error": e.to_string() })),
    };

    let update = match updater.check().await {
        Ok(Some(u)) => u,
        Ok(None) => return Ok(json!({ "ok": false, "error": "Nu există actualizări disponibile." })),
        Err(e) => return Ok(json!({ "ok": false, "error": e.to_string() })),
    };

    let mut downloaded: usize = 0;
    let app_handle = app.clone();
    let bytes = match update
        .download(
            |chunk_len, content_len| {
                downloaded += chunk_len;
                let percent = content_len
                    .filter(|&total| total > 0)
                    .map(|total| (downloaded as f64 / total as f64) * 100.0)
                    .unwrap_or(0.0);
                let _ = app_handle.emit(
                    "updater:progress",
                    json!({
                        "downloaded": downloaded,
                        "total": content_len,
                        "percent": percent
                    }),
                );
            },
            || {},
        )
        .await
    {
        Ok(b) => b,
        Err(e) => return Ok(json!({ "ok": false, "error": e.to_string() })),
    };

    let version = update.version.clone();
    *state.downloaded_update.lock().await = Some((update, bytes));

    Ok(json!({
        "ok": true,
        "version": version
    }))
}

#[tauri::command]
pub async fn updater_restart(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    state.is_quitting.store(true, Ordering::SeqCst);
    let pending = state.downloaded_update.lock().await.take();
    if let Some((update, bytes)) = pending {
        let _ = update.install(bytes);
    }
    app.restart();
}

#[tauri::command]
pub async fn updater_install_downloaded(
    app: AppHandle,
    state: State<'_, AppState>,
    _installer_path: Option<String>,
) -> Result<Value, String> {
    let pending = state.downloaded_update.lock().await.take();
    let Some((update, bytes)) = pending else {
        return Ok(json!({
            "ok": false,
            "error": "Nu există un pachet de actualizare descărcat."
        }));
    };

    match update.install(bytes) {
        Ok(_) => {
            state.is_quitting.store(true, Ordering::SeqCst);
            app.restart();
        }
        Err(e) => Ok(json!({
            "ok": false,
            "error": e.to_string()
        })),
    }
}

#[tauri::command]
pub fn updater_get_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}
