use tauri::WebviewWindow;

/// Applies native window vibrancy matching the active theme.
/// On Windows 11 uses Mica, falling back to Acrylic on older builds.
pub fn apply_theme_vibrancy(window: &WebviewWindow, is_dark: bool) {
    #[cfg(target_os = "windows")]
    {
        if window_vibrancy::apply_mica(window, Some(is_dark)).is_err() {
            let tint = if is_dark {
                (18, 18, 22, 200)
            } else {
                (245, 245, 250, 200)
            };
            let _ = window_vibrancy::apply_acrylic(window, Some(tint));
        }
    }

    #[cfg(target_os = "macos")]
    {
        let _ = window_vibrancy::apply_vibrancy(
            window,
            window_vibrancy::NSVisualEffectMaterial::HudWindow,
            None,
            None,
        );
    }

    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let _ = (window, is_dark);
    }
}
