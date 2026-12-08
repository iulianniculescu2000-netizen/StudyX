use std::sync::atomic::Ordering;
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_updater::UpdaterExt;

use crate::state::AppState;

fn parse_changes(body: Option<&str>) -> Vec<String> {
    let Some(raw) = body else {
        return Vec::new();
    };
    raw.lines()
        .map(str::trim)
        .filter(|line| !line.is_empty() && !line.starts_with('#'))
        .map(|line| {
            line.strip_prefix("- ")
                .or_else(|| line.strip_prefix("* "))
                .unwrap_or(line)
                .trim()
                .to_string()
        })
        .filter(|line| !line.is_empty())
        .collect()
}

#[tauri::command]
pub async fn updater_check(app: AppHandle) -> Result<Value, String> {
    let updater = app.updater().map_err(|e| e.to_string())?;

    match updater.check().await {
        Ok(Some(update)) => {
            let release_date = update
                .date
                .map(|d| d.to_string())
                .unwrap_or_default();
            let changes = parse_changes(update.body.as_deref());
            Ok(json!({
                "localVersion": update.current_version,
                "hasUpdate": true,
                "version": update.version,
                "latestVersion": update.version,
                "releaseDate": release_date,
                "changes": changes,
                "files": [],
                "delivery": "native",
                "isSequential": false,
                "stepsRemaining": 1,
                "contentUpdates": []
            }))
        }
        Ok(None) => {
            let local = app.package_info().version.to_string();
            Ok(json!({
                "localVersion": local,
                "hasUpdate": false,
                "version": local,
                "latestVersion": local,
                "releaseDate": "",
                "changes": [],
                "files": [],
                "delivery": "native",
                "contentUpdates": []
            }))
        }
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub async fn updater_download(
    app: AppHandle,
    state: State<'_, AppState>,
    _manifest: Option<Value>,
) -> Result<Value, String> {
    let updater = app.updater().map_err(|e| e.to_string())?;

    let update = match updater.check().await {
        Ok(Some(u)) => u,
        Ok(None) => return Err("Nu există actualizări disponibile.".to_string()),
        Err(e) => return Err(e.to_string()),
    };

    let mut downloaded: usize = 0;
    let app_handle = app.clone();
    let bytes = update
        .download(
            |chunk_len, content_len| {
                downloaded += chunk_len;
                let total = content_len.unwrap_or(0);
                let percent = if total > 0 {
                    ((downloaded as f64 / total as f64) * 100.0).round() as u32
                } else {
                    0
                };
                let _ = app_handle.emit(
                    "updater:progress",
                    json!({
                        "received": downloaded,
                        "total": total,
                        "percent": percent
                    }),
                );
            },
            || {},
        )
        .await
        .map_err(|e| e.to_string())?;

    let version = update.version.clone();
    *state.downloaded_update.lock().await = Some((update, bytes));

    Ok(json!({
        "mode": "native",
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
        return Err("Nu există un pachet de actualizare descărcat.".to_string());
    };

    match update.install(bytes) {
        Ok(_) => {
            state.is_quitting.store(true, Ordering::SeqCst);
            app.restart();
        }
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn updater_get_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}
