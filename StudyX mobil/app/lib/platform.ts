import { App } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { SxEnv } from './env';
import { checkGithubUpdate } from './updates';

interface SystemThemePlugin {
  getInsets(): Promise<{ top: number; bottom: number; left: number; right: number }>;
  setBackground(opts: { color: string }): Promise<void>;
  addListener(event: 'insets', cb: (insets: { top: number; bottom: number; left: number; right: number }) => void): Promise<{ remove: () => Promise<void> }>;
}

interface ApkUpdaterPlugin {
  download(opts: { url: string; version: string }): Promise<void>;
  install(): Promise<{ needsPermission?: boolean }>;
  cleanup(): Promise<void>;
  openInstallSettings(): Promise<void>;
  addListener(event: 'progress', cb: (ev: { percent: number }) => void): Promise<{ remove: () => Promise<void> }>;
}

const isNative = Capacitor.isNativePlatform();
const SystemTheme = registerPlugin<SystemThemePlugin>('SystemTheme');
const ApkUpdater = registerPlugin<ApkUpdaterPlugin>('ApkUpdater');

async function downloadUpdate(url: string, version: string, onProgress: (pct: number) => void): Promise<void> {
  const handle = await ApkUpdater.addListener('progress', (e) => onProgress(e.percent));
  try {
    await ApkUpdater.download({ url, version });
  } finally {
    handle.remove().catch(() => {});
  }
}

function applyInsets(e: { top: number; bottom: number; left: number; right: number }) {
  const s = document.documentElement.style;
  s.setProperty('--sx-top', `${e.top}px`);
  s.setProperty('--sx-bottom', `${e.bottom}px`);
  s.setProperty('--sx-left', `${e.left}px`);
  s.setProperty('--sx-right', `${e.right}px`);
}

async function shareFile(filename: string, content: string): Promise<boolean> {
  if (!isNative) {
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  }
  let uri: string;
  let saved = false;
  try {
    uri = (await Filesystem.writeFile({ path: `StudyX/${filename}`, data: content, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true })).uri;
    saved = true;
  } catch {
    uri = (await Filesystem.writeFile({ path: filename, data: content, directory: Directory.Cache, encoding: Encoding.UTF8 })).uri;
  }
  try {
    await Share.share({ title: filename, url: uri, dialogTitle: 'Trimite backup-ul StudyX' });
    return true;
  } catch (err) {
    if (/cancel/i.test(String((err as Error)?.message ?? err))) return saved;
    throw err;
  }
}

export async function createEnv(): Promise<SxEnv> {
  let version = '0.3.5';
  if (isNative) {
    try {
      version = (await App.getInfo()).version || version;
    } catch { /* fallback */ }
    SystemTheme.getInsets().then(applyInsets).catch(() => {});
    ApkUpdater.cleanup().catch(() => {});
    SystemTheme.addListener('insets', applyInsets).catch(() => {});
  }
  return {
    version,
    checkUpdate: () => checkGithubUpdate(version),
    openUrl: (url: string) => { window.open(url, '_system'); },
    canSelfUpdate: isNative,
    downloadUpdate,
    installUpdate: async () => ((await ApkUpdater.install()).needsPermission ? 'permission' : 'started'),
    openInstallSettings: () => { ApkUpdater.openInstallSettings().catch(() => {}); },
    shareFile,
    onTheme: (theme: 'dark' | 'light') => {
      const bg = theme === 'dark' ? '#07090f' : '#eceaf4';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
      if (isNative) {
        SystemTheme.setBackground({ color: bg }).catch(() => {});
        StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
        StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light }).catch(() => {});
      }
    },
  };
}

export function bindBackButton() {
  if (!isNative) return;
  App.addListener('backButton', () => {
    const sx = (window as unknown as { __sx?: { canBack: boolean; S: { tab: string }; canBackInside: () => boolean; go: (tab: string) => void } }).__sx;
    if (!sx) return App.exitApp();
    if (sx.canBack) {
      if (sx.S.tab !== 'panou' && !sx.canBackInside()) return sx.go('panou');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    } else {
      App.exitApp();
    }
  });
}

const vib = (pat: number | number[]) => {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pat);
  } catch { /* ignore */ }
};

const tapLight = (ms = 10) => {
  if (isNative) Haptics.impact({ style: ImpactStyle.Light }).catch(() => vib(ms));
  else vib(ms);
};

export function hapticSuccess(enabled: boolean) {
  if (enabled) tapLight(10);
}

export function hapticError(enabled: boolean) {
  if (!enabled) return;
  if (isNative) {
    Haptics.impact({ style: ImpactStyle.Light })
      .then(() => new Promise<void>((r) => setTimeout(r, 80)))
      .then(() => Haptics.impact({ style: ImpactStyle.Light }))
      .catch(() => vib([10, 60, 10]));
  } else {
    vib([10, 60, 10]);
  }
}
