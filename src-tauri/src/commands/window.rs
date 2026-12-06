use std::sync::atomic::Ordering;
use tauri::{AppHandle, State, WebviewWindow};
use tauri_plugin_notification::NotificationExt;

use crate::state::AppState;
use crate::vibrancy::apply_theme_vibrancy;

#[tauri::command]
pub fn set_zoom_factor(window: WebviewWindow, factor: f64) -> Result<(), String> {
    if !factor.is_finite() || factor <= 0.0 {
        return Err("Invalid zoom factor".to_string());
    }
    window.set_zoom(factor).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_theme(window: WebviewWindow, is_dark: bool) {
    apply_theme_vibrancy(&window, is_dark);
}

#[tauri::command]
pub fn set_content_protection(window: WebviewWindow, enabled: bool) -> bool {
    window.set_content_protected(enabled).is_ok()
}

#[tauri::command]
pub fn app_ready(window: WebviewWindow) {
    let _ = window.show();
    let _ = window.set_focus();
}

#[tauri::command]
pub fn destroy_window(window: WebviewWindow, state: State<'_, AppState>) {
    state.is_quitting.store(true, Ordering::SeqCst);
    let _ = window.destroy();
}

#[tauri::command]
pub fn notify_show(app: AppHandle, title: Option<String>, body: Option<String>) -> bool {
    let title = title.unwrap_or_else(|| "StudyX".to_string());
    let body = body.unwrap_or_default();
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .is_ok()
}
