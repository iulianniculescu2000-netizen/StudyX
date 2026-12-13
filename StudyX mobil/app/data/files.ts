import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';

const isNative = Capacitor.isNativePlatform();
const DIR = 'studyx-date';
const filePath = (key: string) => `${DIR}/${key.replace(/[^A-Za-z0-9_.-]/g, '_')}.json`;

let dirReady: Promise<void> | null = null;
function ensureDir(): Promise<void> {
  return (dirReady ||= Filesystem.mkdir({ path: DIR, directory: Directory.Data, recursive: true })
    .then(() => undefined)
    .catch(() => undefined));
}

export async function fileSet(key: string, data: string): Promise<void> {
  if (!isNative) return;
  await ensureDir();
  const target = filePath(key);
  const tmp = `${target}.tmp`;
  await Filesystem.writeFile({ path: tmp, data, directory: Directory.Data, encoding: Encoding.UTF8 });
  try { await Filesystem.deleteFile({ path: target, directory: Directory.Data }); } catch { /* nimic */ }
  await Filesystem.rename({ from: tmp, to: target, directory: Directory.Data, toDirectory: Directory.Data });
}

export async function fileGet(key: string): Promise<string | null> {
  if (!isNative) return null;
  for (const path of [filePath(key), `${filePath(key)}.tmp`]) {
    try {
      const res = await Filesystem.readFile({ path, directory: Directory.Data, encoding: Encoding.UTF8 });
      if (typeof res.data === 'string' && res.data) return res.data;
    } catch { /* următorul */ }
  }
  return null;
}

export async function fileDel(key: string): Promise<void> {
  if (!isNative) return;
  for (const path of [filePath(key), `${filePath(key)}.tmp`]) {
    try { await Filesystem.deleteFile({ path, directory: Directory.Data }); } catch { /* nimic */ }
  }
}

export async function fileKeys(): Promise<string[]> {
  if (!isNative) return [];
  try {
    const res = await Filesystem.readdir({ path: DIR, directory: Directory.Data });
    return res.files
      .map((f) => (typeof f === 'string' ? f : f.name))
      .filter((n) => n.endsWith('.json'))
      .map((n) => n.slice(0, -5));
  } catch {
    return [];
  }
}
