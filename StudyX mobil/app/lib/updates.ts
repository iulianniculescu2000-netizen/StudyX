import type { UpdateResult } from './env';

// Fir separat de desktop: repo-ul public studyx-mobil-releases are doar versiunile de telefon,
// ca un release de mobil să nu ajungă niciodată în calea updaterului desktopului (studyx-releases).
// Un release valid: publicat (nu draft/prerelease), eticheta cu versiunea (de ex. mobile-v0.1.3), un .apk atașat.
export const MOBILE_RELEASES_REPO = 'iulianniculescu2000-netizen/studyx-mobil-releases';
const RELEASES_API = `https://api.github.com/repos/${MOBILE_RELEASES_REPO}/releases?per_page=30`;
const LATEST_API = `https://api.github.com/repos/${MOBILE_RELEASES_REPO}/releases/latest`;

type GhAsset = { name: string; browser_download_url: string; size: number };
type GhRelease = { tag_name: string; name: string | null; body: string | null; draft: boolean; prerelease: boolean; published_at: string; assets: GhAsset[] };

const parse = (v: string) => (v.match(/\d+(\.\d+){0,2}/)?.[0] ?? '0').split('.').map(Number);

export function isNewer(a: string, b: string): boolean {
  const x = parse(a), y = parse(b);
  for (let i = 0; i < 3; i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  }
  return false;
}

const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];

function formatRelease(r: GhRelease, apk: GhAsset, current: string): UpdateResult {
  const latest = parse(r.tag_name).join('.');
  const d = new Date(r.published_at);
  const notes = (r.body ?? '')
    .split('\n')
    .map((l) => l.replace(/^[-*•\s]+/, '').trim())
    .filter((l) => l && !l.startsWith('#'))
    .slice(0, 6);
  return {
    newer: isNewer(latest, current),
    latest,
    url: apk.browser_download_url,
    notes,
    date: `Publicată pe ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
    size: `${Math.max(1, Math.round(apk.size / 1048576))} MB`,
  };
}

export async function checkGithubUpdate(current: string): Promise<UpdateResult> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 12000);
  const opts = {
    cache: 'no-store' as RequestCache,
    headers: { Accept: 'application/vnd.github+json' },
    signal: ctl.signal,
  };
  try {
    try {
      const latestRes = await fetch(LATEST_API, opts);
      if (latestRes.ok) {
        const rel = (await latestRes.json()) as GhRelease;
        const apk = !rel.draft && !rel.prerelease ? rel.assets?.find((a) => a.name.toLowerCase().endsWith('.apk')) : undefined;
        if (apk) return formatRelease(rel, apk, current);
      }
    } catch (e) {
      if (ctl.signal.aborted) throw e;
    }

    let res: Response;
    try {
      res = await fetch(RELEASES_API, opts);
    } catch {
      throw new Error('Fără conexiune la GitHub. Verifică internetul și încearcă din nou.');
    }
    if (res.status === 404) return { newer: false, latest: current }; // repo-ul de mobil încă nu are nimic
    if (res.status === 403) throw new Error('GitHub a limitat temporar verificările. Încearcă peste câteva minute.');
    if (!res.ok) throw new Error(`GitHub a răspuns cu eroarea ${res.status}.`);
    const list = (await res.json()) as GhRelease[];
    const mobile = list
      .filter((r) => !r.draft && !r.prerelease)
      .map((r) => ({ r, apk: r.assets.find((a) => a.name.toLowerCase().endsWith('.apk')) }))
      .filter((x): x is { r: GhRelease; apk: GhAsset } => !!x.apk)
      .sort((a, b) => (isNewer(a.r.tag_name, b.r.tag_name) ? -1 : 1));
    const top = mobile[0];
    if (!top) return { newer: false, latest: current };
    return formatRelease(top.r, top.apk, current);
  } finally {
    clearTimeout(t);
  }
}
