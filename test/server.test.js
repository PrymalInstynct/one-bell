import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { createConnection } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../server/app.js';
import { openStore } from '../server/store.js';
import { WEIGHTS } from '../src/app/text.js';

let dir, store, server, base;
const person = { name: 'Sam', level: 'new', goal: 'balance', bells: [16, 24], bell: 24, minutes: 20, days: 3, avoid: ['knee'], extra: 'dropped' };
const workout = (more = {}) => ({ ended: Date.now(), seconds: 900, bell: 16, format: 'pairs', title: 'Heavy Weather', feel: 'good', picks: ['row'], items: [{ move: 'row', sets: 3, reps: 24, seconds: 0 }], ...more });
const call = async (method, path, body, headers = {}) => { const r = await fetch(base + path, { method, headers: { ...(body && { 'Content-Type': 'application/json' }), ...headers }, body: body && (typeof body === 'string' ? body : JSON.stringify(body)) }); const t = await r.text(); let data = t; try { data = JSON.parse(t); } catch { /* text */ } return { status: r.status, data, headers: r.headers }; };

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'onebell-')); mkdirSync(join(dir, 'dist/assets'), { recursive: true });
  writeFileSync(join(dir, 'dist/index.html'), '<title>One Bell</title>'); writeFileSync(join(dir, 'dist/assets/a.js'), 'let a = 1;'.repeat(50)); writeFileSync(join(dir, 'dist/assets/a.wasm'), 'asm'.repeat(50));
  writeFileSync(join(dir, 'secret.txt'), 'outside dist'); symlinkSync(join(dir, 'secret.txt'), join(dir, 'dist/leak.txt'));
  store = openStore(join(dir, 'a.db')); server = createApp({ store, dist: join(dir, 'dist'), hosts: ['127.0.0.1', 'bell.test'], version: { version: '1.2.3', commit: 'abc' } });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => { server.close(); store.close(); rmSync(dir, { recursive: true }); });

describe('server', () => {
  it('keeps people and workouts, and saving twice changes nothing', async () => {
    const id = randomUUID(), sid = randomUUID();
    expect((await call('PUT', `/api/profiles/${id}`, person)).data).toMatchObject({ id, name: 'Sam', bell: 24, liked: [], unit: 'lb' });
    expect((await call('GET', '/api/profiles')).data.find(p => p.id === id).extra).toBeUndefined();
    for (let i = 0; i < 2; i++) expect((await call('PUT', `/api/profiles/${id}/sessions/${sid}`, workout())).status).toBe(200);
    expect((await call('GET', `/api/profiles/${id}/sessions`)).data).toHaveLength(1);
    expect((await call('GET', '/api/household?since=0')).data.find(s => s.profile === id)).toMatchObject({ seconds: 900, title: 'Heavy Weather' });
    const file = await call('GET', `/api/profiles/${id}/export`); expect(file.data.sessions[0].id).toBe(sid); expect(file.headers.get('content-disposition')).toContain('one-bell.json');
    const other = randomUUID(); await call('PUT', `/api/profiles/${other}`, person);
    expect((await call('PUT', `/api/profiles/${other}/sessions/${sid}`, workout())).status).toBe(409); expect((await call('DELETE', `/api/profiles/${other}/sessions/${sid}`)).status).toBe(404);
    expect((await call('DELETE', `/api/profiles/${id}`)).status).toBe(200); expect((await call('GET', `/api/profiles/${id}/sessions`)).data).toEqual([]);
  });
  it('refuses bad data', async () => {
    const id = randomUUID(); await call('PUT', `/api/profiles/${id}`, person);
    for (const bad of [{ ...person, name: '' }, { ...person, bells: [] }, { ...person, level: 'god' }, { ...person, avoid: ['<b>'] }, [], '{']) expect((await call('PUT', `/api/profiles/${randomUUID()}`, bad)).status).toBe(400);
    for (const bad of [{ ended: 'x' }, { feel: 'meh' }, { items: [{ move: 'row', reps: -1 }] }, { seconds: 1e9 }, { ended: Date.now() + 3 * 864e5 }]) expect((await call('PUT', `/api/profiles/${id}/sessions/${randomUUID()}`, workout(bad))).status).toBe(400);
    expect((await call('PUT', `/api/profiles/${randomUUID()}/sessions/${randomUUID()}`, workout())).status).toBe(404); expect((await call('PUT', '/api/profiles/nope', person)).status).toBe(404);
    expect((await call('PUT', `/api/profiles/${id}`, { ...person, name: 'x'.repeat(300000) })).status).toBe(413);
  });
  it('accepts every bell size offered by the UI', async () => {
    const sizes = [...new Set([...WEIGHTS.kg, ...WEIGHTS.lb])].sort((a, b) => a - b);
    const id = randomUUID(), bells = sizes;
    const saved = await call('PUT', `/api/profiles/${id}`, { ...person, bells, bell: bells.at(-1) });
    expect(saved.status).toBe(200);
    expect(saved.data.bells).toEqual(bells);
    expect(saved.data.bell).toBe(bells.at(-1));
  });
  it('keeps the usual rests, and people from before have none', async () => {
    const path = `/api/profiles/${randomUUID()}`, save = async rest => (await call('PUT', path, { ...person, rest })).data;
    expect('rest' in await save(undefined)).toBe(false); expect((await save({ exercise: 0, set: null, round: 90, nap: 5 })).rest).toEqual({ exercise: 0, round: 90 });
    for (const bad of [{ set: -1 }, { set: '30' }, { round: 601 }, [], 30]) expect((await call('PUT', path, { ...person, rest: bad })).status, JSON.stringify(bad)).toBe(400);
  });
  it('keeps what the camera saw, as numbers only', async () => {
    const id = randomUUID(), sid = randomUUID(), path = `/api/profiles/${id}/sessions/`, all = path.slice(0, -1), seen = [{ move: 'row', reps: 24, clean: 20, secs: 2.4, cues: { chest: 4 } }]; await call('PUT', `/api/profiles/${id}`, person);
    expect((await call('PUT', path + sid, workout({ seen: [{ ...seen[0], picture: 'data:image/png;base64,AAAA' }] }))).status).toBe(200); expect((await call('GET', all)).data[0].seen).toEqual(seen);
    for (const bad of [{}, [{ move: 'row' }], [{ ...seen[0], reps: -1 }], [{ ...seen[0], cues: { '<b>': 1 } }], [{ ...seen[0], cues: { chest: 'much' } }], Array(31).fill(seen[0])]) expect((await call('PUT', path + randomUUID(), workout({ seen: bad }))).status, JSON.stringify(bad).slice(0, 90)).toBe(400);
    await call('PUT', path + randomUUID(), workout()); expect((await call('GET', all)).data.filter(s => 'seen' in s)).toHaveLength(1);
    expect((await call('PUT', path + sid, workout({ seen: [{ ...seen[0], unsure: 2 }], chains: [5, 12] }))).status).toBe(200); expect((await call('GET', all)).data.find(s => s.chains)).toMatchObject({ chains: [5, 12], seen: [{ unsure: 2 }] });
    for (const chains of [5, [4], ['12'], [1e9], Array(201).fill(5)]) expect((await call('PUT', path + randomUUID(), workout({ chains }))).status).toBe(400);
  });
  it('refuses writes from other websites and unknown host names', async () => {
    const path = `/api/profiles/${randomUUID()}`;
    expect((await call('PUT', path, person, { Origin: 'https://evil.example' })).status).toBe(403); expect((await call('PUT', path, person, { Origin: base })).status).toBe(200); expect((await call('DELETE', path, undefined, { Origin: 'null' })).status).toBe(403);
    expect((await call('PUT', path, JSON.stringify(person), { 'Content-Type': 'text/plain' })).status).toBe(415);
    expect((await call('PUT', path, person, { 'Content-Type': 'Application/JSON; charset=utf-8' })).status).toBe(200);
    // Fetch Metadata: block cross-site API reads and cross-origin/same-site API writes.
    expect((await call('GET', '/api/profiles', undefined, { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403);
    expect((await call('GET', '/api/profiles', undefined, { 'Sec-Fetch-Site': 'same-origin' })).status).toBe(200);
    expect((await call('GET', '/api/profiles', undefined, { 'Sec-Fetch-Site': 'none' })).status).toBe(200);
    expect((await call('PUT', path, person, { 'Sec-Fetch-Site': 'same-site' })).status).toBe(403);
    expect((await call('DELETE', path, undefined, { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403);
    const host = name => new Promise(ok => request(`${base}/`, { headers: { Host: name } }, r => { r.resume(); ok(r.statusCode); }).end());
    expect(await host('evil.example')).toBe(421); expect(await host('bell.test:8092')).toBe(200); expect(await host('BELL.TEST:8092')).toBe(200);
    // Raw HTTP/1.0 without Host header + Origin: null must not bypass the origin check even when ALLOWED_HOSTS is empty.
    const open = createApp({ store }); await new Promise(ok => open.listen(0, '127.0.0.1', ok));
    try {
      const raw = req => new Promise((ok, no) => {
        const s = createConnection(open.address().port, '127.0.0.1', () => s.write(req));
        let out = ''; s.on('data', d => { out += d; }); s.on('end', () => ok(out)); s.on('error', no);
      });
      const res = await raw(`DELETE /api/profiles/${randomUUID()} HTTP/1.0\r\nOrigin: null\r\n\r\n`);
      expect(res.split('\r\n')[0]).toContain('403');
      expect((await raw('GET //evil.example/api/profiles HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n')).split('\r\n')[0]).toContain('400');
      expect((await raw('GET // HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n')).split('\r\n')[0]).toContain('400');
    } finally { open.close(); }
  });
  it('enforces exact API routes, safe headers, method checks, and input invariants', async () => {
    const id = randomUUID(), sid = randomUUID();
    await call('PUT', `/api/profiles/${id}`, person);
    await call('PUT', `/api/profiles/${id}/sessions/${sid}`, workout({ note: 'Good\nset' }));
    // Trailing path segments must not match an existing route.
    expect((await call('DELETE', `/api/profiles/${id}/sessions/${sid}/extra`)).status).toBe(404);
    expect((await call('GET', `/api/profiles/${id}/sessions`)).data).toHaveLength(1);
    // Prototype-property slugs, control chars, and invalid count invariants are rejected.
    for (const bad of [
      { ...person, avoid: ['constructor'] }, { ...person, skin: 'toString' },
      { ...person, name: 'Sam\x00' }, { ...person, name: 'Sam\nSmith' }, { ...person, days: 3.5 },
    ]) expect((await call('PUT', `/api/profiles/${randomUUID()}`, bad)).status, JSON.stringify(bad)).toBe(400);
    for (const bad of [
      { format: 'valueOf' }, { title: 'Hi\x1b[31m' }, { note: 'Bad\x00note' },
      { items: [{ move: 'constructor', sets: 1, reps: 10, seconds: 0 }] },
      { items: [{ move: 'row', sets: 1, reps: 10.5, seconds: 0 }] },
      { chains: [5.5] },
      { seen: [{ move: 'row', reps: 5, clean: 6, cues: {} }] },
      { seen: [{ move: 'row', reps: 5, clean: 4, unsure: 2, cues: {} }] },
      { seen: [{ move: 'row', reps: 5, clean: 4, cues: { toString: 1 } }] },
    ]) expect((await call('PUT', `/api/profiles/${id}/sessions/${randomUUID()}`, workout(bad))).status, JSON.stringify(bad)).toBe(400);
    // Methods and symlink exclusion.
    expect((await call('POST', '/healthz')).status).toBe(405);
    expect((await call('POST', '/version.json')).status).toBe(405);
    expect((await call('GET', '/leak.txt')).status).toBe(404);
    expect(server.headersTimeout).toBeLessThanOrEqual(15_000);
    expect(server.requestTimeout).toBeLessThanOrEqual(30_000);
  });
  it('bounds profile and session growth while still allowing updates', async () => {
    const capped = openStore(join(dir, 'cap.db'), { maxProfiles: 1, maxSessions: 1 });
    const app = createApp({ store: capped }); await new Promise(ok => app.listen(0, '127.0.0.1', ok));
    const url = `http://127.0.0.1:${app.address().port}`;
    const send = async (method, path, body) => (await fetch(url + path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).status;
    try {
      const id = randomUUID(), sid = randomUUID();
      expect(await send('PUT', `/api/profiles/${id}`, person)).toBe(200);
      expect(await send('PUT', `/api/profiles/${id}`, { ...person, name: 'Updated' })).toBe(200);
      expect(await send('PUT', `/api/profiles/${randomUUID()}`, person)).toBe(507);
      expect(await send('PUT', `/api/profiles/${id}/sessions/${sid}`, workout())).toBe(200);
      expect(await send('PUT', `/api/profiles/${id}/sessions/${sid}`, workout({ title: 'Updated' }))).toBe(200);
      expect(await send('PUT', `/api/profiles/${id}/sessions/${randomUUID()}`, workout())).toBe(507);
    } finally { app.close(); capped.close(); }
  });
  it('serves the app with safe headers', async () => {
    const page = await call('GET', '/'); expect(page.data).toContain('One Bell'); expect(page.headers.get('content-security-policy')).toContain("default-src 'self'"); expect(page.headers.get('cache-control')).toBe('no-cache'); expect(page.headers.get('cross-origin-resource-policy')).toBe('same-origin');
    const js = await call('GET', '/assets/a.js'); expect(js.headers.get('content-encoding')).toBe('gzip'); expect(js.headers.get('cache-control')).toContain('immutable');
    // The camera is for this page alone, and the pose model may run while other code may not.
    const csp = page.headers.get('content-security-policy'); expect(csp).toContain("script-src 'self' 'wasm-unsafe-eval';"); expect(csp).not.toMatch(/'unsafe-(eval|inline)'|https?:\/\/(?!www\.youtube-nocookie\.com)/); expect(page.headers.get('permissions-policy')).toBe('camera=(self), microphone=(), geolocation=()');
    const wasm = await call('GET', '/assets/a.wasm'); expect(wasm.headers.get('content-type')).toBe('application/wasm'); expect(wasm.headers.get('content-encoding')).toBe('gzip');
    for (const p of ['/../package.json', '/%2e%2e/a.db', '/assets/none.js']) expect((await call('GET', p)).status).toBe(404);
    expect((await call('POST', '/')).status).toBe(405); expect((await call('GET', '/healthz')).data).toBe('ok'); expect((await call('GET', '/version.json')).data.version).toBe('1.2.3');
  });
  it('reopens its own database and refuses a newer one', () => {
    const path = join(dir, 'b.db'), id = randomUUID(); let s = openStore(path); s.saveProfile(id, person); s.close(); s = openStore(path); expect(s.profiles()).toHaveLength(1); s.close();
    const raw = new DatabaseSync(path); raw.exec('PRAGMA user_version = 99'); raw.close(); expect(() => openStore(path)).toThrow(/newer app/);
  });
});
