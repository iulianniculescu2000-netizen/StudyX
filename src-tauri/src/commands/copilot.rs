use std::fs;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, State};

use crate::state::AppState;

fn state_file(user_data_dir: &Path) -> std::path::PathBuf {
    user_data_dir.join("copilot-state.json")
}

fn read_disconnected(user_data_dir: &Path) -> bool {
    let Ok(raw) = fs::read_to_string(state_file(user_data_dir)) else {
        return false;
    };
    serde_json::from_str::<Value>(&raw)
        .ok()
        .and_then(|v| v.get("disconnected").and_then(|d| d.as_bool()))
        .unwrap_or(false)
}

fn write_disconnected(user_data_dir: &Path, disconnected: bool) {
    let path = state_file(user_data_dir);
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let payload = json!({ "disconnected": disconnected });
    if let Ok(s) = serde_json::to_string_pretty(&payload) {
        let _ = fs::write(path, s.as_bytes());
    }
}

#[tauri::command]
pub async fn copilot_status(
    state: State<'_, AppState>,
    options: Option<Value>,
) -> Result<Value, String> {
    let wants_connect = options
        .as_ref()
        .and_then(|v| v.get("connect"))
        .and_then(|v| v.as_bool())
        .unwrap_or(false);

    if wants_connect {
        write_disconnected(&state.user_data_dir, false);
    } else if read_disconnected(&state.user_data_dir) {
        return Ok(json!({
            "state": "disconnected",
            "isAuthenticated": false,
            "login": null,
            "authType": null,
            "host": null,
            "quota": null,
            "lastModel": null,
            "statusMessage": "Deconectat în StudyX"
        }));
    }

    Ok(json!({
        "state": "unauthenticated",
        "isAuthenticated": false,
        "login": null,
        "authType": null,
        "host": null,
        "quota": null,
        "lastModel": null,
        "statusMessage": "GitHub Copilot nu este configurat în backend-ul nativ."
    }))
}

#[tauri::command]
pub async fn copilot_stream(
    app: AppHandle,
    state: State<'_, AppState>,
    payload: Value,
) -> Result<Value, String> {
    let request_id = payload
        .get("requestId")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    if !request_id.is_empty() {
        let flag = Arc::new(AtomicBool::new(false));
        state
            .copilot_aborts
            .lock()
            .await
            .insert(request_id.clone(), flag);
    }

    let _ = app.emit(
        "copilot:stream-event",
        json!({
            "requestId": request_id,
            "type": "error",
            "error": "GitHub Copilot streaming nu este disponibil încă în runtime-ul nativ."
        }),
    );

    if !request_id.is_empty() {
        state.copilot_aborts.lock().await.remove(&request_id);
    }

    Ok(json!({
        "ok": false,
        "error": "GitHub Copilot streaming nu este disponibil încă în runtime-ul nativ."
    }))
}

#[tauri::command]
pub async fn copilot_abort(
    state: State<'_, AppState>,
    request_id: String,
) -> Result<Value, String> {
    let guard = state.copilot_aborts.lock().await;
    if let Some(flag) = guard.get(&request_id) {
        flag.store(true, Ordering::SeqCst);
        return Ok(json!({ "ok": true }));
    }
    Ok(json!({ "ok": false }))
}

#[tauri::command]
pub async fn copilot_switch_account(
    _state: State<'_, AppState>,
    account_key: String,
) -> Result<Value, String> {
    let _ = account_key;
    Ok(json!({
        "ok": false,
        "error": "Schimbarea contului Copilot nu este disponibilă încă în runtime-ul nativ."
    }))
}

#[tauri::command]
pub async fn copilot_login_start(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<Value, String> {
    state.copilot_login_cancel.store(false, Ordering::SeqCst);
    let _ = app.emit(
        "copilot:login-event",
        json!({
            "type": "error",
            "error": "Autentificarea GitHub Copilot nu este disponibilă încă în runtime-ul nativ."
        }),
    );
    Ok(json!({
        "ok": false,
        "error": "Autentificarea GitHub Copilot nu este disponibilă încă în runtime-ul nativ."
    }))
}

#[tauri::command]
pub async fn copilot_login_cancel(state: State<'_, AppState>) -> Result<Value, String> {
    state.copilot_login_cancel.store(true, Ordering::SeqCst);
    Ok(json!({ "ok": true }))
}

#[tauri::command]
pub async fn copilot_login_open_page(_app: AppHandle) -> Result<Value, String> {
    Ok(json!({ "ok": false }))
}

#[tauri::command]
pub async fn copilot_disconnect(state: State<'_, AppState>) -> Result<Value, String> {
    write_disconnected(&state.user_data_dir, true);
    Ok(json!({ "ok": true }))
}
