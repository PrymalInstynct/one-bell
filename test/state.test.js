import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const profile = (id = 'person') => ({ id, name: 'Sam', bells: [16], bell: 16, level: 'new', goal: 'balance', minutes: 20, days: 3 });
const session = { id: 'workout', ended: Date.now(), seconds: 900, bell: 16, format: 'pairs', title: 'A workout', feel: 'good', items: [] };

let state, requests;
beforeEach(async () => {
  vi.resetModules();
  const values = new Map();
  vi.stubGlobal('localStorage', { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) });
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('setInterval', () => {});
  vi.stubGlobal('document', { visibilityState: 'hidden' });
  requests = [];
  vi.stubGlobal('fetch', vi.fn(async (path, init = {}) => {
    requests.push({ path, init });
    return { ok: true, status: 200, json: async () => path === '/api/profiles' ? [profile()] : [] };
  }));
  state = await import('../src/app/state.js');
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('offline state queue', () => {
  it('sends a profile before its workout and a later profile edit', async () => {
    state.set({ profiles: [profile()], me: profile(), sessions: [] });
    await state.saveMe({ name: 'First save' });
    state.addSession(session);
    await state.saveMe({ name: 'Final name' });
    await state.flush();
    expect(requests.slice(0, 3).map(r => [r.init.method, r.path])).toEqual([
      ['PUT', '/api/profiles/person'],
      ['PUT', '/api/profiles/person/sessions/workout'],
      ['PUT', '/api/profiles/person'],
    ]);
    expect(requests.at(-1).path).toMatch(/^\/api\/household\?since=/);
    expect(JSON.parse(requests[2].init.body).name).toBe('Final name');
    expect(state.app.queue).toEqual([]);
  });

  it('coalesces offline edits without moving a new profile behind its first workout', async () => {
    const online = globalThis.fetch;
    vi.stubGlobal('fetch', async () => { throw new TypeError('offline'); });
    await state.createMe(profile());
    state.addSession(session);
    await state.flush();
    await state.saveMe({ name: 'Edited' });
    expect(state.app.queue.map(x => x.path)).toEqual(['profiles/person', 'profiles/person/sessions/workout']);
    vi.stubGlobal('fetch', online);
    await state.flush();
    expect(JSON.parse(requests[0].init.body).name).toBe('Edited');
    expect(requests[1].path).toBe('/api/profiles/person/sessions/workout');
  });

  it('moves an old queued profile edit ahead of its workout', async () => {
    state.set({ queue: [
      { method: 'PUT', path: 'profiles/person/sessions/workout', body: session },
      { method: 'PUT', path: 'profiles/person', body: { ...profile(), name: 'Edited offline' } },
    ] });
    await state.flush();
    expect(requests.map(r => r.path)).toEqual(['/api/profiles/person', '/api/profiles/person/sessions/workout']);
    expect(state.app.queue).toEqual([]);
  });

  it('waits for an in-flight flush before reading profiles', async () => {
    let finishWrite;
    vi.stubGlobal('fetch', vi.fn((path, init = {}) => {
      requests.push({ path, init });
      if (init.method === 'PUT') return new Promise(resolve => { finishWrite = () => resolve({ ok: true, status: 200, json: async () => ({}) }); });
      return Promise.resolve({ ok: true, status: 200, json: async () => [profile()] });
    }));
    state.set({ queue: [{ method: 'PUT', path: 'profiles/person', body: profile() }] });
    const pending = state.flush();
    const choose = state.choose('person');
    await Promise.resolve();
    expect(requests.map(r => r.path)).toEqual(['/api/profiles/person']);
    finishWrite();
    await Promise.all([pending, choose]);
    expect(requests.slice(0, 3).map(r => r.path)).toEqual(['/api/profiles/person', '/api/profiles', '/api/profiles/person/sessions']);
  });

  it('loads cached profiles when offline', async () => {
    const values = new Map([
      ['onebell.profiles', JSON.stringify([profile()])],
      ['onebell.me', JSON.stringify('person')],
      ['onebell.cache.person', JSON.stringify({ me: profile(), sessions: [session] })],
    ]);
    vi.stubGlobal('localStorage', { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) });
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
    vi.resetModules(); state = await import('../src/app/state.js');
    await state.load();
    expect(state.app).toMatchObject({ offline: true, me: profile(), sessions: [session], profiles: [profile()] });
  });

  it('clears cached and waiting local state when deleting a profile', async () => {
    const values = new Map([
      ['onebell.cache.person', JSON.stringify({ me: profile(), sessions: [session] })],
      ['onebell.waiting.person', JSON.stringify({ workout: { seed: 's' } })],
    ]);
    vi.stubGlobal('localStorage', { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) });
    vi.resetModules(); state = await import('../src/app/state.js');
    state.set({ profiles: [profile()], me: profile(), sessions: [session] });
    await state.deleteMe();
    expect(values.has('onebell.cache.person')).toBe(false);
    expect(values.has('onebell.waiting.person')).toBe(false);
  });
});
