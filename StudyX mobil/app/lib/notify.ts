/**
 * Mementoul zilnic (notificări locale, doar pe Android). În browser nu face nimic, iar interfața arată doar setările.
 * ID-urile 7000–7099 sunt ale mementoului; la fiecare programare le anulăm pe cele vechi și punem următoarele ~7 zile.
 */
import { Capacitor } from '@capacitor/core';

export const notifSupported = Capacitor.isNativePlatform();
const CHANNEL = 'sx-daily';
const ID_MIN = 7000, ID_MAX = 7099;

export type Reminder = { id: number; at: Date; title: string; body: string; extra?: Record<string, string> };

type LN = typeof import('@capacitor/local-notifications').LocalNotifications;
let plugin: LN | null = null;
async function ln(): Promise<LN | null> {
  if (!notifSupported) return null;
  if (!plugin) plugin = (await import('@capacitor/local-notifications')).LocalNotifications;
  return plugin;
}

let channelReady = false;
export async function ensureChannel(L: LN) {
  if (channelReady) return;
  try { await L.createChannel({ id: CHANNEL, name: 'Memento zilnic', description: 'Un mesaj pe zi ca să nu pierzi ritmul la grile', importance: 3, vibration: true }); } catch { /* Android < 8 */ }
  channelReady = true;
}

export type PermResult = { ok: boolean; state: string; err?: string };

/** Cere permisiunea (Android 13+) și spune exact ce a răspuns sistemul: 'granted' | 'denied' | 'prompt' | 'error'. */
export async function requestNotifPermission(): Promise<PermResult> {
  try {
    const L = await ln(); if (!L) return { ok: false, state: 'unsupported' };
    // Canalul există înainte de cerere: pe unele telefoane fereastra de permisiune și pagina „Notificări” din Android depind de el.
    await ensureChannel(L);
    let p = await L.checkPermissions();
    if (p.display === 'granted') return { ok: true, state: 'granted' };
    p = await L.requestPermissions();
    return { ok: p.display === 'granted', state: p.display };
  } catch (e) {
    return { ok: false, state: 'error', err: String((e as Error)?.message || e) };
  }
}

/** Compatibilitate: true = putem afișa notificări. */
export async function ensurePermission(): Promise<boolean> { return (await requestNotifPermission()).ok; }

export async function hasPermission(): Promise<boolean> {
  const L = await ln(); if (!L) return false;
  return (await L.checkPermissions()).display === 'granted';
}

async function cancelOurs(L: LN) {
  const pend = await L.getPending();
  const ours = pend.notifications.filter((n) => n.id >= ID_MIN && n.id <= ID_MAX);
  if (ours.length) await L.cancel({ notifications: ours.map((n) => ({ id: n.id })) });
}

/** Înlocuiește mementourile programate cu lista dată (gol = oprește). */
export async function scheduleReminders(list: Reminder[]): Promise<void> {
  const L = await ln(); if (!L) return;
  try {
    await cancelOurs(L);
    if (!list.length) return;
    if ((await L.checkPermissions()).display !== 'granted') return;
    await ensureChannel(L);
    await L.schedule({
      notifications: list.map((n) => ({
        id: n.id, title: n.title, body: n.body, largeBody: n.body,
        schedule: { at: n.at, allowWhileIdle: true },
        extra: n.extra ?? {}, channelId: CHANNEL, smallIcon: 'ic_stat_studyx', iconColor: '#5b5cf0', autoCancel: true,
      })),
    });
  } catch (e) { console.warn('memento', e); }
}

/** Atingerea unei notificări: primim `extra` (ex. { key: 'errday' }). */
export async function onReminderTap(cb: (extra: Record<string, string>) => void): Promise<void> {
  const L = await ln(); if (!L) return;
  await L.addListener('localNotificationActionPerformed', (e) => cb((e.notification?.extra as Record<string, string>) || {}));
}
