// What the app knows, and how it stays in step with the server. Works without a connection: changes wait in line.
import { useEffect, useState } from 'preact/hooks';

const keep = {
  get(key, or) { try { return JSON.parse(localStorage.getItem(`onebell.${key}`)) ?? or; } catch { return or; } },
  set(key, value) { try { if (value === null) localStorage.removeItem(`onebell.${key}`); else localStorage.setItem(`onebell.${key}`, JSON.stringify(value)); } catch { /* storage full or blocked: carry on without it */ } },
};
const DEVICE = { voice: true, voiceDetail: 'standard', speaker: 'heart', slow: false, beeps: true, buzz: true, motion: 'auto', camera: false, lens: null, ask: true };
export const app = { ready: false, offline: false, profiles: keep.get('profiles', []), me: null, sessions: [], household: [], queue: keep.get('queue', []), workout: keep.get('workout', null), play: keep.get('play', null), result: null, day: keep.get('day', null), device: { ...DEVICE, ...keep.get('device', {}) }, toast: null };
const listeners = new Set();
export const set = changes => {
  Object.assign(app, changes);
  for (const key of ['profiles', 'queue', 'workout', 'play', 'day', 'device']) if (key in changes) keep.set(key, changes[key]);
  if (app.me && ('sessions' in changes || 'me' in changes)) keep.set(`cache.${app.me.id}`, { me: app.me, sessions: app.sessions.slice(-400) });
  listeners.forEach(f => f());
};
export function useApp() {
  const [, redraw] = useState(0);
  useEffect(() => { const f = () => redraw(n => n + 1); listeners.add(f); f(); return () => listeners.delete(f); }, []);
  return app;
}
/** Saves the player without redrawing everything. */
export const keepPlay = play => { app.play = play; keep.set('play', play); };

let toastTimer;
export const say = toast => { set({ toast }); clearTimeout(toastTimer); toastTimer = setTimeout(() => set({ toast: null }), 3500); };

/** randomUUID only exists on secure pages, and people may open the app by its plain address. */
export const uuid = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join(''); };

async function call(method, path, body) {
  const r = await fetch(`/api/${path}`, { method, ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw Object.assign(new Error((await r.json().catch(() => ({}))).error ?? `Error ${r.status}`), { status: r.status });
  return r.json();
}
let sending;
/** Readers must wait for an in-flight save too, especially when changing profiles. */
export function flush() {
  return sending ??= drain().finally(() => { sending = null; });
}
async function drain() {
  while (app.queue.length) {
    // Older clients could put an edited profile behind its first offline workout.
    const [head] = app.queue, parent = head.path.split('/sessions/')[0];
    const first = app.queue.find(x => x.method === 'PUT' && x.path === parent) ?? head;
    try { await call(first.method, first.path, first.body); } catch (e) {
      if (!e.status || e.status >= 500 || e.status === 429) { set({ offline: true }); return; }
      if (!(first.method === 'DELETE' && e.status === 404)) say(`The server refused a change: ${e.message}`);
    }
    set({ queue: app.queue.filter(x => x !== first), offline: false });
  }
}
function push(method, path, body) {
  const queue = [...app.queue], index = queue.findIndex(x => x.path === path && x.method === method);
  queue[index < 0 ? queue.length : index] = { method, path, body };
  set({ queue });
  return flush();
}

const strip = ({ id, ...rest }) => rest;
/** One person with their workouts: from the server, or without a connection from what this device remembers. */
async function find(id) {
  await flush();
  const cached = () => {
    const cache = keep.get(`cache.${id}`, null);
    return { profiles: app.profiles.length || !cache ? app.profiles : [cache.me], me: cache?.me ?? null, sessions: cache?.sessions ?? [], offline: true };
  };
  // A readable server can still be refusing writes. Don't overwrite local changes.
  if (app.queue.length) return cached();
  try {
    const profiles = await call('GET', 'profiles'), me = profiles.find(p => p.id === id) ?? null;
    const sessions = me ? await call('GET', `profiles/${id}/sessions`) : [];
    return { profiles, me, sessions, offline: false };
  } catch (e) {
    if (e.status) say(e.message);
    return cached();
  }
}
export async function load() { set(await find(keep.get('me', null))); if (!app.offline) household(); }
/** Is it worth asking who is training? Not with one person, and not on a device that was told to stop. */
export const asks = () => app.device.ask && app.profiles.length > 1;
export const household = () => call('GET', `household?since=${Date.now() - 15 * 864e5}`).then(list => set({ household: list })).catch(() => {});
const NOTHING = { workout: null, play: null, result: null, day: null };
/** Somebody else takes over this device. What the last person was in the middle of waits here until they are back. */
function handOver(id) {
  const last = keep.get('me', null); if (last === id) return {};
  if (last) keep.set(`waiting.${last}`, { workout: app.workout, play: app.play, day: app.day });
  const own = keep.get(`waiting.${id}`, {}); keep.set(`waiting.${id}`, null); keep.set('me', id);
  return { ...NOTHING, ...own };
}
let asked = 0;
/** Changes who is training, and tells whether it worked. Until the workouts of the next person are here, everything stays as it is. */
export async function choose(id) {
  const mine = ++asked, name = app.profiles.find(p => p.id === id)?.name, found = await find(id);
  if (mine !== asked) return false;
  if (!found.me) { set({ profiles: found.profiles }); say(found.offline ? `No connection, and this device doesn’t know the workouts of ${name} yet.` : `${name} is not here any more.`); return false; }
  set({ ...handOver(id), ...found }); if (!found.offline) household(); return true;
}
/** Forgets about a choice that is still on its way. */
export const stay = () => { asked++; };
const leave = () => { keep.set('me', null); set({ me: null, sessions: [], ...NOTHING }); };
export function saveMe(changes) { const me = { ...app.me, ...changes }; set({ me, profiles: app.profiles.map(p => (p.id === me.id ? me : p)) }); return push('PUT', `profiles/${me.id}`, strip(me)); }
export function createMe(profile) { const me = { id: uuid(), avoid: [], knows: [], hidden: [], liked: [], skin: 'one', created: Date.now(), ...profile }; set({ ...handOver(me.id), me, sessions: [], profiles: [...app.profiles, me] }); return push('PUT', `profiles/${me.id}`, strip(me)); }
export function deleteMe() { const { id } = app.me; set({ profiles: app.profiles.filter(p => p.id !== id), queue: app.queue.filter(x => !x.path.startsWith(`profiles/${id}`)) }); keep.set(`cache.${id}`, null); keep.set(`waiting.${id}`, null); leave(); return push('DELETE', `profiles/${id}`); }
export function addSession(session) { const s = { id: uuid(), ended: Date.now(), ...session }; set({ sessions: [...app.sessions, s] }); push('PUT', `profiles/${app.me.id}/sessions/${s.id}`, strip(s)).then(household); return s; }
export function removeSession(id) { set({ sessions: app.sessions.filter(s => s.id !== id) }); return push('DELETE', `profiles/${app.me.id}/sessions/${id}`); }

/** Sends what waits, and notices when the connection is there again. */
const reconnect = async () => { await flush(); if (app.offline && !app.queue.length) await call('GET', 'profiles').then(profiles => set({ profiles, offline: false }), () => {}); };
addEventListener('online', reconnect);
addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reconnect(); });
setInterval(() => { if (app.queue.length || app.offline) reconnect(); }, 30000);
