use std::path::{Component, Path, PathBuf};

/// Returns the StudyX user data directory (`STUDYX_USER_DATA` or `%APPDATA%\StudyX`).
pub fn user_data_dir() -> PathBuf {
    if let Ok(override_dir) = std::env::var("STUDYX_USER_DATA") {
        let trimmed = override_dir.trim();
        if !trimmed.is_empty() {
            return PathBuf::from(trimmed);
        }
    }
    dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("StudyX")
}

/// Validates and sanitizes a storage identifier (`profileId`, `namespace`).
/// Rejects empty strings, overly long IDs, and path-traversal tokens.
pub fn safe_id(id: &str) -> Option<String> {
    if id.is_empty() || id.len() > 128 {
        return None;
    }
    if id == "." || id == ".." || id.contains('/') || id.contains('\\') || id.contains("..") {
        return None;
    }
    let sanitized: String = id
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '_' || c == '-' {
                c
            } else {
                '_'
            }
        })
        .collect();
    if sanitized.is_empty() {
        None
    } else {
        Some(sanitized)
    }
}

/// Normalizes a path lexically (resolving `.` and `..` without hitting disk).
pub fn normalize_lexical(path: &Path) -> PathBuf {
    let mut out = PathBuf::new();
    for comp in path.components() {
        match comp {
            Component::CurDir => {}
            Component::ParentDir => {
                if !out.pop() {
                    out.push(comp);
                }
            }
            other => out.push(other),
        }
    }
    out
}

/// Returns true if `target` is equal to `root` or strictly inside `root`.
/// Comparison is case-insensitive on Windows.
pub fn is_path_inside(root: &Path, target: &Path) -> bool {
    let norm_root = normalize_lexical(root);
    let norm_target = normalize_lexical(target);

    #[cfg(target_os = "windows")]
    {
        let r = norm_root.to_string_lossy().to_lowercase();
        let t = norm_target.to_string_lossy().to_lowercase();
        let r_trimmed = r.trim_end_matches(['\\', '/']);
        let t_trimmed = t.trim_end_matches(['\\', '/']);
        if t_trimmed == r_trimmed {
            return true;
        }
        let prefix = format!("{}\\", r_trimmed);
        t_trimmed.starts_with(&prefix) || t_trimmed.starts_with(&format!("{}/", r_trimmed))
    }

    #[cfg(not(target_os = "windows"))]
    {
        norm_target == norm_root || norm_target.starts_with(&norm_root)
    }
}

/// Validates that `path_str` is an existing regular file with an allowed extension
/// and size within `max_bytes`.
pub fn resolve_readable_file(path_str: &str, allowed_exts: &[&str], max_bytes: u64) -> Option<PathBuf> {
    if path_str.is_empty() {
        return None;
    }
    let path = PathBuf::from(path_str);
    if !path.is_absolute() {
        return None;
    }
    let ext = path.extension()?.to_str()?.to_ascii_lowercase();
    if !allowed_exts.iter().any(|allowed| *allowed == ext) {
        return None;
    }
    let meta = std::fs::metadata(&path).ok()?;
    if !meta.is_file() || meta.len() > max_bytes {
        return None;
    }
    Some(path)
}
