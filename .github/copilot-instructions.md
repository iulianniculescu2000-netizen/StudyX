# StudyX — Repository & Architecture Guide

`main` is the single active branch for both **StudyX Desktop** and **StudyX Mobil**.

## 1. StudyX Desktop (v1.5.4) — Tauri v2 + Rust + React

- **Backend (Rust / Tauri v2)**: Located in `src-tauri/` (`src-tauri/Cargo.toml`, `src-tauri/src/`).
  - Native SQLite storage with WAL + FTS5 (`rusqlite`)
  - Native PDF engine (`lopdf`) and hybrid BM25 + vector RRF book search
  - Native Copilot OAuth/SSE client (`reqwest`), Windows Mica vibrancy (`window-vibrancy`), and auto-updater (`tauri-plugin-updater`)
- **Frontend**: React 19 + TypeScript + Vite in `src/`, communicating with Rust via Tauri IPC (`tauriBridge`).
- **Legacy note**: `electron/` is kept from v1.4.x only for legacy reference. All new desktop backend features, IPC commands, and bugfixes belong in `src-tauri/`.

## 2. StudyX Mobil (v0.3.5) — Capacitor 8 + Android + React

- Located in `StudyX mobil/` (`StudyX mobil/package.json`).
- Built with Capacitor 8 (`StudyX mobil/Android/`), React 19, TypeScript, Zustand, and Vite (`StudyX mobil/vite.mobile.config.ts`).
- Generated Android build outputs (`.gradle/`, `capacitor-cordova-android-plugins/`, `app/src/main/assets/public/`, `*.apk`) are gitignored and must not be committed.

## 3. Key Commands

- **Desktop frontend**:
  - `npm run build` (`tsc -b && vite build`)
  - `npm run type-check` (`tsc -b`)
  - `npm run test:run` (`vitest run`)
- **Desktop Rust backend**:
  - `cargo test --manifest-path src-tauri/Cargo.toml`
- **Mobile (`StudyX mobil/`)**:
  - `cd "StudyX mobil"; npm run build`
  - `cd "StudyX mobil"; npm run sync` (`npm run build && cap sync android`)
