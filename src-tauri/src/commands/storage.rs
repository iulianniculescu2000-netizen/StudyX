use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::sync::atomic::Ordering;
use chrono::Utc;
use serde_json::{json, Value};
use tauri::{AppHandle, State};

use crate::db::{DbStats, FtsSearchHit, SearchDocInput};
use crate::paths::safe_id;
use crate::state::AppState;

const MAX_STORAGE_BYTES: usize = 500 * 1024 * 1024;

#[cfg_attr(not(test), allow(dead_code))]
pub(crate) fn save_profile_namespace(
    user_data_dir: &Path,
    profile_id: &str,
    namespace: &str,
    serialized: &str,
) -> std::io::Result<bool> {
    if serialized.len() > MAX_STORAGE_BYTES {
        return Ok(false);
    }
    let Some(s_id) = safe_id(profile_id) else {
        return Ok(false);
    };
    let Some(s_ns) = safe_id(namespace) else {
        return Ok(false);
    };

    let storage_dir = user_data_dir.join("profiles").join(s_id);
    let file_path = storage_dir.join(format!("{s_ns}.json"));
    let tmp_path = storage_dir.join(format!("{s_ns}.json.tmp"));

    fs::create_dir_all(&storage_dir)?;
    fs::write(&tmp_path, serialized.as_bytes())?;
    fs::rename(&tmp_path, &file_path)?;
    Ok(true)
}

pub(crate) fn load_profile_namespace(
    user_data_dir: &Path,
    profile_id: &str,
    namespace: &str,
) -> Result<Value, String> {
    let Some(s_id) = safe_id(profile_id) else {
        return Ok(Value::Null);
    };
    let Some(s_ns) = safe_id(namespace) else {
        return Ok(Value::Null);
    };

    let file_path = user_data_dir
        .join("profiles")
        .join(s_id)
        .join(format!("{s_ns}.json"));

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
}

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

    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.save_namespace(&s_id, &s_ns, &serialized)?;
    Ok(true)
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

    let db_hit = {
        let db = state.db.lock().map_err(|e| e.to_string())?;
        db.load_namespace(&s_id, &s_ns)?
    };

    if let Some(payload) = db_hit {
        return match serde_json::from_str::<Value>(&payload) {
            Ok(parsed) => Ok(parsed),
            Err(_) => Ok(json!({
                "__corrupt": true,
                "__namespace": s_ns
            })),
        };
    }

    // One-time fallback to legacy JSON file on disk.
    let user_data_dir = state.user_data_dir.clone();
    let s_id_disk = s_id.clone();
    let s_ns_disk = s_ns.clone();
    let disk_val = tokio::task::spawn_blocking(move || {
        load_profile_namespace(&user_data_dir, &s_id_disk, &s_ns_disk)
    })
    .await
    .map_err(|e| e.to_string())??;

    if !disk_val.is_null()
        && disk_val.get("__corrupt").and_then(|v| v.as_bool()) != Some(true)
    {
        if let Ok(serialized) = serde_json::to_string(&disk_val) {
            if let Ok(db) = state.db.lock() {
                let _ = db.save_namespace(&s_id, &s_ns, &serialized);
            }
        }
    }

    Ok(disk_val)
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
    let target = profiles_root.join(&s_id);
    if target.parent() != Some(profiles_root.as_path()) {
        return Ok(false);
    }

    {
        let db = state.db.lock().map_err(|e| e.to_string())?;
        db.delete_profile(&s_id)?;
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
pub async fn db_fts_upsert(
    state: State<'_, AppState>,
    profile_id: String,
    docs: Vec<SearchDocInput>,
) -> Result<usize, String> {
    let Some(s_id) = safe_id(&profile_id) else {
        return Err("Invalid profile_id".to_string());
    };
    let mut db = state.db.lock().map_err(|e| e.to_string())?;
    db.upsert_search_docs(&s_id, &docs)
}

#[tauri::command]
pub async fn db_fts_search(
    state: State<'_, AppState>,
    profile_id: String,
    query: String,
    limit: Option<usize>,
) -> Result<Vec<FtsSearchHit>, String> {
    let Some(s_id) = safe_id(&profile_id) else {
        return Ok(Vec::new());
    };
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.fts_search(&s_id, &query, limit.unwrap_or(20))
}

#[tauri::command]
pub async fn db_stats(state: State<'_, AppState>) -> Result<DbStats, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.db_stats()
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

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    struct TempDirGuard(PathBuf);

    impl TempDirGuard {
        fn new(label: &str) -> Self {
            let nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0);
            let dir = std::env::temp_dir().join(format!(
                "studyx-storage-{label}-{}-{nanos}",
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
    fn atomic_save_and_load_round_trip() {
        let dir = TempDirGuard::new("roundtrip");
        let payload = r#"{"cards":[{"id":1,"front":"Q"}]}"#;

        let saved = save_profile_namespace(&dir.0, "default", "flashcards", payload)
            .expect("save should not error");
        assert!(saved);

        let profile_dir = dir.0.join("profiles").join("default");
        assert!(profile_dir.join("flashcards.json").exists());
        assert!(!profile_dir.join("flashcards.json.tmp").exists());

        let loaded = load_profile_namespace(&dir.0, "default", "flashcards")
            .expect("load should succeed");
        assert_eq!(loaded, json!({"cards": [{"id": 1, "front": "Q"}]}));
    }

    #[test]
    fn load_returns_null_when_missing_or_invalid_id() {
        let dir = TempDirGuard::new("missing");
        let missing = load_profile_namespace(&dir.0, "default", "notes")
            .expect("missing file should return Ok(Null)");
        assert_eq!(missing, Value::Null);

        let traversal = load_profile_namespace(&dir.0, "../evil", "notes")
            .expect("invalid id should return Ok(Null)");
        assert_eq!(traversal, Value::Null);
    }

    #[test]
    fn corrupt_json_is_quarantined() {
        let dir = TempDirGuard::new("corrupt");
        let profile_dir = dir.0.join("profiles").join("default");
        fs::create_dir_all(&profile_dir).expect("create profile dir");
        let target = profile_dir.join("decks.json");
        fs::write(&target, "{not valid json").expect("write corrupt json");

        let loaded = load_profile_namespace(&dir.0, "default", "decks")
            .expect("corrupt load should succeed with marker");
        assert_eq!(
            loaded,
            json!({
                "__corrupt": true,
                "__namespace": "decks"
            })
        );
        assert!(!target.exists());

        let quarantined: Vec<String> = fs::read_dir(&profile_dir)
            .expect("read profile dir")
            .filter_map(|e| e.ok())
            .filter_map(|e| e.file_name().into_string().ok())
            .filter(|name| name.starts_with("decks.json.corrupt-"))
            .collect();
        assert_eq!(quarantined.len(), 1);
    }
}
