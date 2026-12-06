use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;
use serde_json::{json, Value};
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;
use unicode_normalization::UnicodeNormalization;
use walkdir::WalkDir;

use crate::paths::{is_path_inside, normalize_lexical, safe_id};
use crate::state::AppState;

const BUNDLED_ROOT: &str = "studyx:bundled";
const MAX_PDF_BYTES: u64 = 200 * 1024 * 1024;
const LIST_MAX_FILES: usize = 5000;
const LIST_MAX_DEPTH: usize = 8;
const MAX_RESOLVE_DIRS: usize = 400;
const MAX_DETECT_DIRS: usize = 1500;

const OPENABLE_EXTS: &[&str] = &[
    "pdf", "doc", "docx", "odt", "ppt", "pptx", "xls", "xlsx", "txt", "jpg", "jpeg", "png",
    "heic", "webp",
];

fn real_root(root: &str, bundled_books_dir: &Path) -> PathBuf {
    if root == BUNDLED_ROOT {
        bundled_books_dir.to_path_buf()
    } else {
        PathBuf::from(root)
    }
}

fn resolve_inside_root(root: &Path, rel_path: &str, exts: &[&str]) -> Option<PathBuf> {
    if root.as_os_str().is_empty() || rel_path.is_empty() {
        return None;
    }
    let rel = rel_path.replace('\\', "/");
    let rel_p = Path::new(&rel);
    if rel_p.is_absolute() {
        return None;
    }
    let base = normalize_lexical(root);
    let full = normalize_lexical(&base.join(rel_p));
    if !is_path_inside(&base, &full) {
        return None;
    }
    let ext = full.extension()?.to_str()?.to_ascii_lowercase();
    if !exts.iter().any(|e| *e == ext) {
        return None;
    }
    Some(full)
}

fn fold_diacritics(input: &str) -> String {
    input
        .nfd()
        .filter(|c| !unicode_normalization::char::is_combining_mark(*c))
        .collect::<String>()
        .to_lowercase()
}

fn is_skipped_dir_name(name: &str) -> bool {
    if name.starts_with('.') {
        return true;
    }
    let lower = name.to_ascii_lowercase();
    matches!(
        lower.as_str(),
        "node_modules" | "$recycle.bin" | "system volume information" | "appdata"
    )
}

fn list_subdirs(dir: &Path) -> Vec<String> {
    let Ok(entries) = fs::read_dir(dir) else {
        return Vec::new();
    };
    entries
        .filter_map(|e| e.ok())
        .filter_map(|e| {
            let ft = e.file_type().ok()?;
            if !ft.is_dir() {
                return None;
            }
            let name = e.file_name().into_string().ok()?;
            if is_skipped_dir_name(&name) {
                return None;
            }
            Some(name)
        })
        .collect()
}

fn safe_expected(expected: Option<Vec<String>>) -> Vec<String> {
    let Some(list) = expected else {
        return Vec::new();
    };
    list.into_iter()
        .filter(|rel| !rel.is_empty() && rel.len() < 300)
        .map(|rel| rel.replace('\\', "/"))
        .filter(|rel| {
            let p = Path::new(rel);
            !p.is_absolute() && !rel.split('/').any(|seg| seg == "..")
        })
        .collect()
}

struct DirScore {
    has_carti: bool,
    has_capitole: bool,
    books: usize,
    value: usize,
}

fn score_dir(dir: &Path, expected: &[String]) -> DirScore {
    let names: Vec<String> = list_subdirs(dir).into_iter().map(|n| fold_diacritics(&n)).collect();
    let has_carti = names.iter().any(|n| n == "carti");
    let has_capitole = names.iter().any(|n| n == "capitole");
    let books = expected
        .iter()
        .filter(|rel| {
            let mut p = dir.to_path_buf();
            for seg in rel.split('/') {
                p.push(seg);
            }
            p.exists()
        })
        .count();
    let value = books * 10 + if has_carti { 2 } else { 0 } + if has_capitole { 1 } else { 0 };
    DirScore {
        has_carti,
        has_capitole,
        books,
        value,
    }
}

fn norm_key(dir: &Path) -> String {
    normalize_lexical(dir).to_string_lossy().to_lowercase()
}

fn candidates_for(root: &Path) -> Vec<(PathBuf, &'static str)> {
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    let mut add = |dir: PathBuf, via: &'static str| {
        if out.len() >= MAX_RESOLVE_DIRS {
            return;
        }
        let resolved = normalize_lexical(&dir);
        let key = norm_key(&resolved);
        if seen.insert(key) {
            out.push((resolved, via));
        }
    };

    add(root.to_path_buf(), "same");
    for child in list_subdirs(root) {
        let child_path = root.join(&child);
        add(child_path.clone(), "child");
        for grand in list_subdirs(&child_path) {
            add(child_path.join(grand), "child");
        }
    }

    let mut up = root.to_path_buf();
    for _ in 0..3 {
        let Some(parent) = up.parent().map(|p| p.to_path_buf()) else {
            break;
        };
        if parent == up {
            break;
        }
        up = parent;
        add(up.clone(), "parent");
        for child in list_subdirs(&up) {
            add(up.join(child), "other");
        }
    }

    out
}

fn common_bases() -> Vec<PathBuf> {
    let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));
    let mut candidates = vec![
        home.clone(),
        home.join("Desktop"),
        home.join("Documents"),
        home.join("Downloads"),
        home.join("OneDrive"),
        home.join("Google Drive"),
        home.join("My Drive"),
        home.join("OneDrive").join("Desktop"),
        home.join("OneDrive").join("Documents"),
        home.join("Google Drive").join("My Drive"),
    ];
    for drive in ["D:\\", "E:\\", "G:\\"] {
        let d = PathBuf::from(drive);
        candidates.push(d.clone());
        candidates.push(d.join("My Drive"));
    }

    let mut seen = HashSet::new();
    candidates
        .into_iter()
        .filter(|dir| {
            let key = norm_key(dir);
            if !seen.insert(key) {
                return false;
            }
            dir.is_dir()
        })
        .collect()
}

fn roots_file(user_data_dir: &Path) -> PathBuf {
    user_data_dir.join("organizare-roots.json")
}

fn read_roots_map(user_data_dir: &Path) -> HashMap<String, String> {
    let Ok(raw) = fs::read_to_string(roots_file(user_data_dir)) else {
        return HashMap::new();
    };
    serde_json::from_str::<HashMap<String, String>>(&raw).unwrap_or_default()
}

fn write_roots_map(user_data_dir: &Path, roots: &HashMap<String, String>) -> std::io::Result<()> {
    let file = roots_file(user_data_dir);
    let tmp = user_data_dir.join("organizare-roots.json.tmp");
    if let Some(parent) = file.parent() {
        fs::create_dir_all(parent)?;
    }
    let json = serde_json::to_string_pretty(roots).unwrap_or_else(|_| "{}".to_string());
    fs::write(&tmp, json.as_bytes())?;
    fs::rename(&tmp, &file)?;
    Ok(())
}

#[tauri::command]
pub async fn organizare_pick_root(app: AppHandle) -> Result<Option<String>, String> {
    let picked = tokio::task::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_title("Alege folderul cu materialele de studiu (cel care conține Capitole și Carti)")
            .blocking_pick_folder()
    })
    .await
    .map_err(|e| e.to_string())?;

    Ok(picked.and_then(|fp| fp.into_path().ok()).map(|p| p.to_string_lossy().into_owned()))
}

#[tauri::command]
pub async fn organizare_open(
    app: AppHandle,
    state: State<'_, AppState>,
    root: String,
    rel_path: String,
) -> Result<Value, String> {
    let base = real_root(&root, &state.bundled_books_dir);
    let Some(full) = resolve_inside_root(&base, &rel_path, OPENABLE_EXTS) else {
        return Ok(json!({ "ok": false, "error": "Fișier invalid." }));
    };

    match app.opener().open_path(full.to_string_lossy().as_ref(), None::<&str>) {
        Ok(_) => Ok(json!({ "ok": true })),
        Err(_) => Ok(json!({
            "ok": false,
            "error": "Fișierul nu a putut fi deschis. Verifică dacă folderul e încă acolo (Drive conectat?)."
        })),
    }
}

#[tauri::command]
pub async fn organizare_read_pdf(
    state: State<'_, AppState>,
    root: String,
    rel_path: String,
) -> Result<tauri::ipc::Response, String> {
    let base = real_root(&root, &state.bundled_books_dir);
    let Some(full) = resolve_inside_root(&base, &rel_path, &["pdf"]) else {
        return Err("Fișier invalid.".to_string());
    };

    tokio::task::spawn_blocking(move || -> Result<tauri::ipc::Response, String> {
        let real_base = fs::canonicalize(&base).map_err(|_| {
            "Fișierul nu a putut fi citit. Verifică dacă folderul e încă acolo (Drive conectat?).".to_string()
        })?;
        let real_full = fs::canonicalize(&full).map_err(|_| {
            "Fișierul nu a putut fi citit. Verifică dacă folderul e încă acolo (Drive conectat?).".to_string()
        })?;
        if !is_path_inside(&real_base, &real_full) {
            return Err("Fișier invalid.".to_string());
        }
        let meta = fs::metadata(&real_full).map_err(|_| "Fișier invalid.".to_string())?;
        if !meta.is_file() {
            return Err("Fișier invalid.".to_string());
        }
        if meta.len() > MAX_PDF_BYTES {
            return Err("Fișierul PDF este prea mare pentru a fi afișat în aplicație.".to_string());
        }
        let bytes = fs::read(&real_full).map_err(|_| {
            "Fișierul nu a putut fi citit. Verifică dacă folderul e încă acolo (Drive conectat?).".to_string()
        })?;
        Ok(tauri::ipc::Response::new(bytes))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn organizare_list_pdfs(
    root: String,
    sub: Option<String>,
) -> Result<Value, String> {
    let sub = sub.unwrap_or_else(|| "Capitole".to_string());
    if root.is_empty() || sub.is_empty() {
        return Ok(json!({ "ok": false, "code": "invalid", "error": "Folder invalid." }));
    }
    let base = normalize_lexical(Path::new(&root));
    let start = normalize_lexical(&base.join(&sub));
    if !is_path_inside(&base, &start) {
        return Ok(json!({ "ok": false, "code": "invalid", "error": "Folder invalid." }));
    }

    tokio::task::spawn_blocking(move || -> Value {
        if !start.is_dir() {
            return json!({
                "ok": false,
                "code": "missing",
                "error": format!("Nu găsesc folderul „{sub}” în folderul ales.")
            });
        }

        let mut files = Vec::new();
        let mut truncated = false;

        let walker = WalkDir::new(&start)
            .max_depth(LIST_MAX_DEPTH + 1)
            .follow_links(false)
            .into_iter()
            .filter_entry(|entry| {
                if entry.depth() == 0 {
                    return true;
                }
                let name = entry.file_name().to_string_lossy();
                !name.starts_with('.') && !entry.path_is_symlink()
            });

        for entry in walker.filter_map(|e| e.ok()) {
            if !entry.file_type().is_file() {
                continue;
            }
            let is_pdf = entry
                .path()
                .extension()
                .and_then(|e| e.to_str())
                .map(|e| e.eq_ignore_ascii_case("pdf"))
                .unwrap_or(false);
            if !is_pdf {
                continue;
            }
            if files.len() >= LIST_MAX_FILES {
                truncated = true;
                break;
            }
            if let Ok(meta) = entry.metadata() {
                if let Ok(rel) = entry.path().strip_prefix(&base) {
                    let rel_str = rel.to_string_lossy().replace('\\', "/");
                    let mtime_ms = meta
                        .modified()
                        .ok()
                        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                        .map(|d| d.as_millis() as u64)
                        .unwrap_or(0);
                    files.push(json!({
                        "relPath": rel_str,
                        "size": meta.len(),
                        "mtimeMs": mtime_ms
                    }));
                }
            }
        }

        json!({
            "ok": true,
            "files": files,
            "truncated": truncated
        })
    })
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn organizare_resolve_root(
    root: String,
    expected: Option<Vec<String>>,
) -> Result<Value, String> {
    let root_path = PathBuf::from(&root);
    if root.is_empty() || !root_path.is_absolute() {
        return Ok(json!({ "ok": false, "code": "invalid" }));
    }
    let want = safe_expected(expected);

    tokio::task::spawn_blocking(move || -> Value {
        let Ok(meta) = fs::metadata(&root_path) else {
            return json!({ "ok": false, "code": "missing" });
        };
        if !meta.is_dir() {
            return json!({ "ok": false, "code": "invalid" });
        }

        let mut best: Option<(PathBuf, &'static str, DirScore)> = None;
        for (candidate, via) in candidates_for(&root_path) {
            let s = score_dir(&candidate, &want);
            if !(s.books > 0 || (s.has_carti && s.has_capitole)) {
                continue;
            }
            let replace = match &best {
                None => true,
                Some((_, _, b)) => s.value > b.value,
            };
            if replace {
                best = Some((candidate, via, s));
            }
        }

        match best {
            Some((dir, via, s)) => json!({
                "ok": true,
                "root": dir.to_string_lossy(),
                "via": via,
                "books": s.books,
                "hasCapitole": s.has_capitole
            }),
            None => json!({ "ok": false, "code": "not-found" }),
        }
    })
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn organizare_detect_root(expected: Option<Vec<String>>) -> Result<Value, String> {
    let want = safe_expected(expected);

    tokio::task::spawn_blocking(move || -> Value {
        let mut seen = HashSet::new();
        let mut visited: usize = 0;
        let mut best: Option<(PathBuf, DirScore)> = None;

        let mut consider = |dir: PathBuf| {
            if visited >= MAX_DETECT_DIRS {
                return;
            }
            let resolved = normalize_lexical(&dir);
            let key = norm_key(&resolved);
            if !seen.insert(key) {
                return;
            }
            visited += 1;
            let s = score_dir(&resolved, &want);
            if !(s.books > 0 || (s.has_carti && s.has_capitole)) {
                return;
            }
            let replace = match &best {
                None => true,
                Some((_, b)) => s.value > b.value,
            };
            if replace {
                best = Some((resolved, s));
            }
        };

        for base in common_bases() {
            consider(base.clone());
            for child in list_subdirs(&base) {
                let child_path = base.join(&child);
                consider(child_path.clone());
                for grand in list_subdirs(&child_path) {
                    consider(child_path.join(grand));
                }
            }
        }

        match best {
            Some((dir, s)) => json!({
                "ok": true,
                "root": dir.to_string_lossy(),
                "books": s.books,
                "hasCapitole": s.has_capitole
            }),
            None => json!({ "ok": false, "code": "not-found" }),
        }
    })
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn organizare_root_get(state: State<'_, AppState>, profile_id: String) -> Option<String> {
    let id = safe_id(&profile_id)?;
    let map = read_roots_map(&state.user_data_dir);
    map.get(&id).filter(|v| !v.is_empty()).cloned()
}

#[tauri::command]
pub fn organizare_root_set(
    state: State<'_, AppState>,
    profile_id: String,
    root: Option<String>,
) -> bool {
    let Some(id) = safe_id(&profile_id) else {
        return false;
    };
    if let Some(ref val) = root {
        if val.is_empty() || !Path::new(val).is_absolute() {
            return false;
        }
    }
    let mut map = read_roots_map(&state.user_data_dir);
    match root {
        Some(val) => {
            map.insert(id, val);
        }
        None => {
            map.remove(&id);
        }
    }
    write_roots_map(&state.user_data_dir, &map).is_ok()
}
