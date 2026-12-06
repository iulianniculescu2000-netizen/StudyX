use std::fs;
use std::path::PathBuf;
use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde::Serialize;
use tauri::AppHandle;
use tauri_plugin_dialog::{DialogExt, FilePath};

#[derive(Serialize)]
pub struct JsonFileEntry {
    pub name: String,
    pub content: String,
}

fn file_path_to_pathbuf(fp: FilePath) -> Option<PathBuf> {
    fp.into_path().ok()
}

#[tauri::command]
pub async fn open_json_files(app: AppHandle) -> Result<Option<Vec<JsonFileEntry>>, String> {
    let picked = tokio::task::spawn_blocking(move || {
        app.dialog()
            .file()
            .add_filter("JSON Files", &["json"])
            .blocking_pick_files()
    })
    .await
    .map_err(|e| e.to_string())?;

    let Some(files) = picked else {
        return Ok(None);
    };

    tokio::task::spawn_blocking(move || -> Result<Option<Vec<JsonFileEntry>>, String> {
        let mut entries = Vec::with_capacity(files.len());
        for fp in files {
            let Some(path) = file_path_to_pathbuf(fp) else {
                continue;
            };
            let name = path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("file.json")
                .to_string();
            let content = fs::read_to_string(&path).map_err(|e| e.to_string())?;
            entries.push(JsonFileEntry { name, content });
        }
        Ok(Some(entries))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn open_image_file(app: AppHandle) -> Result<Option<String>, String> {
    let picked = tokio::task::spawn_blocking(move || {
        app.dialog()
            .file()
            .add_filter("Images", &["jpg", "jpeg", "png", "gif", "webp", "bmp"])
            .blocking_pick_file()
    })
    .await
    .map_err(|e| e.to_string())?;

    let Some(fp) = picked else {
        return Ok(None);
    };
    let Some(path) = file_path_to_pathbuf(fp) else {
        return Ok(None);
    };

    tokio::task::spawn_blocking(move || -> Result<Option<String>, String> {
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("jpg")
            .to_ascii_lowercase();
        let mime = match ext.as_str() {
            "png" => "image/png",
            "gif" => "image/gif",
            "webp" => "image/webp",
            "bmp" => "image/bmp",
            _ => "image/jpeg",
        };
        let bytes = fs::read(&path).map_err(|e| e.to_string())?;
        let encoded = STANDARD.encode(bytes);
        Ok(Some(format!("data:{mime};base64,{encoded}")))
    })
    .await
    .map_err(|e| e.to_string())?
}

async fn save_with_filter(
    app: AppHandle,
    default_path: Option<String>,
    content: String,
    filter_name: &'static str,
    filter_ext: &'static str,
) -> Result<bool, String> {
    let picked = tokio::task::spawn_blocking(move || {
        let mut builder = app.dialog().file().add_filter(filter_name, &[filter_ext]);
        if let Some(ref name) = default_path {
            if !name.trim().is_empty() {
                builder = builder.set_file_name(name);
            }
        }
        builder.blocking_save_file()
    })
    .await
    .map_err(|e| e.to_string())?;

    let Some(fp) = picked else {
        return Ok(false);
    };
    let Some(path) = file_path_to_pathbuf(fp) else {
        return Ok(false);
    };

    tokio::task::spawn_blocking(move || -> Result<bool, String> {
        fs::write(&path, content.as_bytes()).map_err(|e| e.to_string())?;
        Ok(true)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn save_file(
    app: AppHandle,
    default_path: Option<String>,
    content: String,
) -> Result<bool, String> {
    save_with_filter(app, default_path, content, "JSON", "json").await
}

#[tauri::command]
pub async fn save_csv_file(
    app: AppHandle,
    default_path: Option<String>,
    content: String,
) -> Result<bool, String> {
    save_with_filter(app, default_path, content, "CSV", "csv").await
}
