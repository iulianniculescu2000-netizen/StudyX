export interface UpdateResult {
  newer: boolean;
  latest: string;
  url?: string;
  notes?: string[];
  date?: string;
  size?: string;
}

export interface SxEnv {
  version: string;
  checkUpdate: () => Promise<UpdateResult>;
  openUrl: (url: string) => void;
  canSelfUpdate: boolean;
  downloadUpdate: (url: string, version: string, onProgress: (pct: number) => void) => Promise<void>;
  installUpdate: () => Promise<'permission' | 'started'>;
  openInstallSettings: () => void;
  shareFile: (filename: string, content: string) => Promise<boolean>;
  onTheme: (theme: 'dark' | 'light') => void;
}
