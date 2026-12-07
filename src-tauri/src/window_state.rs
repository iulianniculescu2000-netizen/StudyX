use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use tauri::{LogicalPosition, LogicalSize, Monitor, WebviewWindow, Window};

pub const MIN_WIDTH: f64 = 900.0;
pub const MIN_HEIGHT: f64 = 620.0;
pub const DEFAULT_WIDTH: f64 = 1280.0;
pub const DEFAULT_HEIGHT: f64 = 800.0;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct WindowState {
    pub width: f64,
    pub height: f64,
    pub x: Option<f64>,
    pub y: Option<f64>,
    pub maximized: bool,
}

impl Default for WindowState {
    fn default() -> Self {
        Self {
            width: DEFAULT_WIDTH,
            height: DEFAULT_HEIGHT,
            x: None,
            y: None,
            maximized: false,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct WorkArea {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

impl WorkArea {
    fn from_monitor(monitor: &Monitor) -> Self {
        let wa = monitor.work_area();
        let scale = monitor.scale_factor();
        let pos = wa.position.to_logical::<f64>(scale);
        let size = wa.size.to_logical::<f64>(scale);
        Self {
            x: pos.x,
            y: pos.y,
            width: size.width,
            height: size.height,
        }
    }

    fn contains(&self, px: f64, py: f64) -> bool {
        px >= self.x && px < self.x + self.width && py >= self.y && py < self.y + self.height
    }

    fn intersection_area(&self, rx: f64, ry: f64, rw: f64, rh: f64) -> f64 {
        let left = self.x.max(rx);
        let top = self.y.max(ry);
        let right = (self.x + self.width).min(rx + rw);
        let bottom = (self.y + self.height).min(ry + rh);
        (right - left).max(0.0) * (bottom - top).max(0.0)
    }
}

pub fn window_state_path(user_data_dir: &Path) -> PathBuf {
    user_data_dir.join("window-state.json")
}

pub fn load_window_state_from_path(path: &Path) -> Option<WindowState> {
    let content = fs::read_to_string(path).ok()?;
    serde_json::from_str::<WindowState>(&content).ok()
}

pub fn save_window_state_to_path(path: &Path, state: &WindowState) -> std::io::Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let serialized = serde_json::to_string_pretty(state)
        .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;
    let tmp_path = path.with_extension("json.tmp");
    fs::write(&tmp_path, serialized.as_bytes())?;
    fs::rename(&tmp_path, path)?;
    Ok(())
}

/// Clamps `state` to minimum bounds (`900x620`) and keeps it within an available
/// monitor work area so the window never opens off-screen.
pub fn clamp_to_work_areas(state: &WindowState, areas: &[WorkArea]) -> WindowState {
    let raw_w = if state.width.is_finite() {
        state.width
    } else {
        DEFAULT_WIDTH
    };
    let raw_h = if state.height.is_finite() {
        state.height
    } else {
        DEFAULT_HEIGHT
    };

    let (x_opt, y_opt) = match (state.x, state.y) {
        (Some(x), Some(y)) if x.is_finite() && y.is_finite() => (Some(x), Some(y)),
        _ => (None, None),
    };

    if areas.is_empty() {
        return WindowState {
            width: raw_w.max(MIN_WIDTH),
            height: raw_h.max(MIN_HEIGHT),
            x: x_opt,
            y: y_opt,
            maximized: state.maximized,
        };
    }

    let target_area = match (x_opt, y_opt) {
        (Some(x), Some(y)) => areas
            .iter()
            .find(|a| a.contains(x, y))
            .or_else(|| {
                areas.iter().max_by(|a, b| {
                    let ia = a.intersection_area(x, y, raw_w.max(MIN_WIDTH), raw_h.max(MIN_HEIGHT));
                    let ib = b.intersection_area(x, y, raw_w.max(MIN_WIDTH), raw_h.max(MIN_HEIGHT));
                    ia.total_cmp(&ib)
                })
            })
            .copied()
            .unwrap_or(areas[0]),
        _ => areas[0],
    };

    let max_w = target_area.width.max(MIN_WIDTH);
    let max_h = target_area.height.max(MIN_HEIGHT);
    let width = raw_w.clamp(MIN_WIDTH, max_w);
    let height = raw_h.clamp(MIN_HEIGHT, max_h);

    let (x, y) = match (x_opt, y_opt) {
        (Some(px), Some(py)) => {
            let max_x = (target_area.x + target_area.width - width).max(target_area.x);
            let max_y = (target_area.y + target_area.height - height).max(target_area.y);
            (
                Some(px.clamp(target_area.x, max_x)),
                Some(py.clamp(target_area.y, max_y)),
            )
        }
        _ => (None, None),
    };

    WindowState {
        width,
        height,
        x,
        y,
        maximized: state.maximized,
    }
}

fn collect_work_areas(window: &WebviewWindow) -> Vec<WorkArea> {
    let mut areas = Vec::new();
    if let Ok(monitors) = window.available_monitors() {
        for monitor in &monitors {
            areas.push(WorkArea::from_monitor(monitor));
        }
    }
    if areas.is_empty() {
        if let Ok(Some(monitor)) = window.current_monitor() {
            areas.push(WorkArea::from_monitor(&monitor));
        }
    }
    areas
}

pub fn restore_window_state(window: &WebviewWindow, user_data_dir: &Path) {
    let path = window_state_path(user_data_dir);
    let Some(saved) = load_window_state_from_path(&path) else {
        return;
    };

    let areas = collect_work_areas(window);
    let clamped = clamp_to_work_areas(&saved, &areas);

    let _ = window.set_size(LogicalSize::new(clamped.width, clamped.height));
    if let (Some(x), Some(y)) = (clamped.x, clamped.y) {
        let _ = window.set_position(LogicalPosition::new(x, y));
    }
    if clamped.maximized {
        let _ = window.maximize();
    }
}

pub fn save_window_state(window: &Window, user_data_dir: &Path) {
    if window.is_minimized().unwrap_or(false) {
        return;
    }

    let path = window_state_path(user_data_dir);
    let maximized = window.is_maximized().unwrap_or(false);

    if maximized {
        let mut state = load_window_state_from_path(&path).unwrap_or_default();
        state.maximized = true;
        let _ = save_window_state_to_path(&path, &state);
        return;
    }

    let scale = window.scale_factor().unwrap_or(1.0);
    let Ok(inner_size) = window.inner_size() else {
        return;
    };
    let logical_size = inner_size.to_logical::<f64>(scale);
    let logical_pos = window
        .outer_position()
        .ok()
        .map(|p| p.to_logical::<f64>(scale));

    let state = WindowState {
        width: logical_size.width.max(MIN_WIDTH),
        height: logical_size.height.max(MIN_HEIGHT),
        x: logical_pos.map(|p| p.x),
        y: logical_pos.map(|p| p.y),
        maximized: false,
    };

    let _ = save_window_state_to_path(&path, &state);
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn unique_temp_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        std::env::temp_dir().join(format!(
            "studyx-window-state-{label}-{}-{nanos}",
            std::process::id()
        ))
    }

    #[test]
    fn round_trip_serialization_and_atomic_write() {
        let dir = unique_temp_dir("roundtrip");
        let path = window_state_path(&dir);
        let original = WindowState {
            width: 1366.0,
            height: 768.0,
            x: Some(120.5),
            y: Some(80.0),
            maximized: true,
        };

        save_window_state_to_path(&path, &original).expect("save should succeed");
        assert!(path.exists());
        assert!(!path.with_extension("json.tmp").exists());

        let loaded = load_window_state_from_path(&path).expect("load should succeed");
        assert_eq!(loaded, original);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn enforces_minimum_bounds() {
        let areas = [WorkArea {
            x: 0.0,
            y: 0.0,
            width: 1920.0,
            height: 1040.0,
        }];
        let too_small = WindowState {
            width: 400.0,
            height: 300.0,
            x: Some(50.0),
            y: Some(50.0),
            maximized: false,
        };

        let clamped = clamp_to_work_areas(&too_small, &areas);
        assert_eq!(clamped.width, MIN_WIDTH);
        assert_eq!(clamped.height, MIN_HEIGHT);
        assert_eq!(clamped.x, Some(50.0));
        assert_eq!(clamped.y, Some(50.0));
    }

    #[test]
    fn clamps_offscreen_position_and_oversized_dimensions() {
        let areas = [WorkArea {
            x: 0.0,
            y: 0.0,
            width: 1920.0,
            height: 1040.0,
        }];
        let offscreen = WindowState {
            width: 2500.0,
            height: 1500.0,
            x: Some(3000.0),
            y: Some(-500.0),
            maximized: false,
        };

        let clamped = clamp_to_work_areas(&offscreen, &areas);
        assert_eq!(clamped.width, 1920.0);
        assert_eq!(clamped.height, 1040.0);
        assert_eq!(clamped.x, Some(0.0));
        assert_eq!(clamped.y, Some(0.0));
    }

    #[test]
    fn clamps_to_secondary_monitor_when_inside_it() {
        let areas = [
            WorkArea {
                x: 0.0,
                y: 0.0,
                width: 1920.0,
                height: 1040.0,
            },
            WorkArea {
                x: 1920.0,
                y: 0.0,
                width: 1280.0,
                height: 720.0,
            },
        ];
        let on_second = WindowState {
            width: 1100.0,
            height: 700.0,
            x: Some(2500.0),
            y: Some(200.0),
            maximized: false,
        };

        let clamped = clamp_to_work_areas(&on_second, &areas);
        assert_eq!(clamped.width, 1100.0);
        assert_eq!(clamped.height, 700.0);
        // 1920 + 1280 - 1100 = 2100 max x; 0 + 720 - 700 = 20 max y
        assert_eq!(clamped.x, Some(2100.0));
        assert_eq!(clamped.y, Some(20.0));
    }

    #[test]
    fn handles_non_finite_values_and_missing_position() {
        let areas = [WorkArea {
            x: 0.0,
            y: 0.0,
            width: 1920.0,
            height: 1040.0,
        }];
        let invalid = WindowState {
            width: f64::NAN,
            height: f64::INFINITY,
            x: Some(f64::NAN),
            y: Some(100.0),
            maximized: false,
        };

        let clamped = clamp_to_work_areas(&invalid, &areas);
        assert_eq!(clamped.width, DEFAULT_WIDTH);
        assert_eq!(clamped.height, DEFAULT_HEIGHT);
        assert_eq!(clamped.x, None);
        assert_eq!(clamped.y, None);
    }
}
