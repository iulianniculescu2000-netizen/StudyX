/**
 * Un depozit cheie → text în IndexedDB, pentru datele profilului. Cheile și conținutul sunt exact cele
 * pe care desktopul le pune în localStorage (`studyx-p-<profil>-<secțiune>` → JSON), doar că IndexedDB
 * nu are limita de ~5–10 MB a localStorage, deci încape și o bancă mare de grile.
 */
const DB_NAME = 'studyx-mobile';
const STORE = 'kv';

let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { dbp = null; reject(req.error); };
    });
  }
  return dbp;
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return db().then((d) => new Promise<T | undefined>((resolve, reject) => {
    const tx = d.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    let value: T | undefined;
    if (req) req.onsuccess = () => { value = req.result; };
    tx.oncomplete = () => resolve(value);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Tranzacție anulată'));
  }));
}

export const idbGet = (key: string) => run<string>('readonly', (s) => s.get(key) as IDBRequest<string>);
export const idbSet = (key: string, value: string) => run('readwrite', (s) => { s.put(value, key); }).then(() => undefined);
export const idbDel = (key: string) => run('readwrite', (s) => { s.delete(key); }).then(() => undefined);
export const idbKeys = () => run<IDBValidKey[]>('readonly', (s) => s.getAllKeys()).then((k) => (k ?? []).map(String));

/** Cere browserului să nu golească singur stocarea când e puțin spațiu (pe Android de obicei e acordat). */
export function askPersistent() {
  try { void navigator.storage?.persist?.(); } catch { /* indisponibil */ }
}
