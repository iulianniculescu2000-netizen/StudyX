use std::fs;
use std::io::ErrorKind;
use std::path::PathBuf;
use std::sync::atomic::Ordering;
use chrono::Utc;
use serde_json::{json, Value};
use tauri::{AppHandle, State};

use crate::paths::safe_id;
use crate::state::AppState;

const MAX_STORAGE_BYTES: usize = 500 * 1024 * 1024;

#[tauri::command]
pub async fn storage_save(
    state: State<'_, AppState>,
    profile_id: String,
    namespace: String,
    serialized: String,
) -> Result<bool, String> {
    if serialized.len() > MAX_STORAGE_BYTES {
        return Ok(false);
    }
    let Some(s_id) = safe_id(&profile_id) else {
        return Ok(false);
    };
    let Some(s_ns) = safe_id(&namespace) else {
        return Ok(false);
    };

    let storage_dir = state.user_data_dir.join("profiles").join(s_id);
    let file_path = storage_dir.join(format!("{s_ns}.json"));
    let tmp_path = storage_dir.join(format!("{s_ns}.json.tmp"));

    let res = tokio::task::spawn_blocking(move || -> std::io::Result<()> {
        fs::create_dir_all(&storage_dir)?;
        fs::write(&tmp_path, serialized.as_bytes())?;
        fs::rename(&tmp_path, &file_path)?;
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?;

    Ok(res.is_ok())
}

#[tauri::command]
pub async fn storage_load(
    state: State<'_, AppState>,
    profile_id: String,
    namespace: String,
) -> Result<Value, String> {
    let Some(s_id) = safe_id(&profile_id) else {
        return Ok(Value::Null);
    };
    let Some(s_ns) = safe_id(&namespace) else {
        return Ok(Value::Null);
    };

    let file_path = state
        .user_data_dir
        .join("profiles")
        .join(s_id)
        .join(format!("{s_ns}.json"));

    tokio::task::spawn_blocking(move || -> Result<Value, String> {
        match fs::read_to_string(&file_path) {
            Ok(content) => match serde_json::from_str::<Value>(&content) {
                Ok(parsed) => Ok(parsed),
                Err(_) => {
                    let ts = Utc::now().format("%Y%m%d%H%M%S");
                    let corrupt_path = file_path.with_extension(format!("json.corrupt-{ts}"));
                    let _ = fs::rename(&file_path, corrupt_path);
                    Ok(json!({
                        "__corrupt": true,
                        "__namespace": s_ns
                    }))
                }
            },
            Err(err) if err.kind() == ErrorKind::NotFound => Ok(Value::Null),
            Err(err) => Err(err.to_string()),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn storage_delete_profile(
    state: State<'_, AppState>,
    profile_id: String,
) -> Result<bool, String> {
    let Some(s_id) = safe_id(&profile_id) else {
        return Ok(false);
    };
    let profiles_root = state.user_data_dir.join("profiles");
    let target = profiles_root.join(s_id);
    if target.parent() != Some(profiles_root.as_path()) {
        return Ok(false);
    }

    let ok = tokio::task::spawn_blocking(move || {
        if !target.exists() {
            return true;
        }
        fs::remove_dir_all(&target).is_ok()
    })
    .await
    .map_err(|e| e.to_string())?;

    Ok(ok)
}

#[tauri::command]
pub async fn auto_backup(
    state: State<'_, AppState>,
    data: String,
    kind: Option<String>,
) -> Result<Value, String> {
    let has_override = std::env::var("STUDYX_USER_DATA")
        .map(|v| !v.trim().is_empty())
        .unwrap_or(false);

    let backup_dir: PathBuf = if has_override {
        state.user_data_dir.join("backups")
    } else {
        dirs::document_dir()
            .unwrap_or_else(|| state.user_data_dir.clone())
            .join("StudyX-Backups")
    };

    let pre_update = kind.as_deref() == Some("pre-update");
    let prefix = if pre_update {
        "studyx-preupdate-"
    } else {
        "studyx-backup-"
    };
    let keep: usize = if pre_update { 3 } else { 10 };

    let result = tokio::task::spawn_blocking(move || -> Result<PathBuf, String> {
        fs::create_dir_all(&backup_dir).map_err(|e| e.to_string())?;

        let mut existing: Vec<String> = fs::read_dir(&backup_dir)
            .map_err(|e| e.to_string())?
            .filter_map(|entry| entry.ok())
            .filter_map(|entry| entry.file_name().into_string().ok())
            .filter(|name| name.starts_with(prefix))
            .collect();
        existing.sort();

        while existing.len() >= keep {
            let oldest = existing.remove(0);
            let _ = fs::remove_file(backup_dir.join(oldest));
        }

        let date_str = Utc::now().format("%Y-%m-%dT%H-%M-%S").to_string();
        let file_path = backup_dir.join(format!("{prefix}{date_str}.json"));
        fs::write(&file_path, data.as_bytes()).map_err(|e| e.to_string())?;
        Ok(file_path)
    })
    .await
    .map_err(|e| e.to_string())?;

    match result {
        Ok(path) => Ok(json!({
            "success": true,
            "path": path.to_string_lossy()
        })),
        Err(err) => Ok(json!({
            "success": false,
            "error": err
        })),
    }
}

#[tauri::command]
pub async fn hard_reset(app: AppHandle, state: State<'_, AppState>) -> Result<bool, String> {
    let user_data = state.user_data_dir.clone();
    let _ = tokio::task::spawn_blocking(move || {
        let profiles = user_data.join("profiles");
        if profiles.exists() {
            let _ = fs::remove_dir_all(profiles);
        }
        let roots = user_data.join("organizare-roots.json");
        if roots.exists() {
            let _ = fs::remove_file(roots);
        }
        let copilot = user_data.join("copilot-state.json");
        if copilot.exists() {
            let _ = fs::remove_file(copilot);
        }
    })
    .await;

    state.is_quitting.store(true, Ordering::SeqCst);
    app.restart();
}
