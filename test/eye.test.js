import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MOVES, list } from '../src/data/moves.js';
import { fromCamera, fromFigure, measures } from '../src/eye/body.js';
import { coach, counts, helps, plan, sight, spot, watches } from '../src/eye/coach.js';
import { follow, place } from '../src/eye/count.js';
import { CHECKS, checksFor, seenFrom } from '../src/eye/form.js';
import { real } from '../src/figure/chip.js';
import { duration, pose } from '../src/figure/solve.js';
import { film } from './person.js';
import { wrong } from './wrong.js';

/** Shows a film to the coach. */
const show = (move, side, looks) => { const c = coach(move, side), events = []; for (const [body, time] of looks) events.push(...c.see(body, time)); return { ...c.report(), events, c }; };
/** Standing where the app sends people. */
const there = move => ({ 'Face the camera': 10, 'Turn halfway to the side': 45, 'Turn your side to the camera': 80 })[spot(move)];
const sideOf = move => (MOVES[move].sides === 2 ? 'R' : null), COUNTED = list('lift').filter(m => counts(m.id)).map(m => m.id);
/** Points recorded from films of a real coach (see clips/README.md). */
const USED = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32];
const clip = name => JSON.parse(readFileSync(new URL(`./clips/${name}.json`, import.meta.url))).map((k, i) => {
  if (!k) return [null, i / 10]; const world = [], flat = []; USED.forEach((at, n) => { const [x, y, z, u, v, seen] = k.slice(n * 6, n * 6 + 6); world[at] = [x / 1000, y / 1000, z / 1000]; flat[at] = [u / 1000, v / 1000, 0, seen / 100]; }); return [fromCamera(world, flat), i / 10];
});

describe('counting', () => {
  it.each([['swing', 'swing', 17], ['squat', 'goblet-squat', 5], ['squat', 'rack-squat', 5], ['floor-press', 'floor-press', 5], ['row', 'row', 3], ['row', 'two-hand-row', 3], ['one-hand-swing', 'one-hand-swing', 14]])('counts the real %s as %s: %i', (name, move, n) => {
    for (const side of MOVES[move].sides === 2 ? ['L', 'R', null] : [null]) { const r = show(move, side, clip(name)); expect(r.reps).toBe(n); expect(r.cues).toEqual({}); expect(r.events.some(e => e.type === 'lost')).toBe(false); }
  });
  it('knows nearly every strength move from its figure', () => { expect(COUNTED.length).toBeGreaterThan(30); for (const id of COUNTED) expect(plan(id).R.power, id).toBeGreaterThan(3); expect(counts('halo')).toBe(true); for (const id of ['slingshot', 'figure-eight']) expect(counts(id)).toBe(false); });
  // The film is made up: someone else's size and tempo, a point that is off by 2 cm, one side half hidden.
  it.each(COUNTED)('counts five rounds of %s, and finds nothing wrong with them', move => {
    for (const [seed, more] of [{}, { view: 90 }, { tempo: 1.3, size: 1.1 }, { tempo: 0.75, size: 0.88 }].entries()) for (const side of MOVES[move].sides === 2 ? ['R', 'L'] : [null]) {
      const r = show(move, side, film(move, { side: side ?? 'R', reps: 5, around: false, seed: seed + 1, ...more })), want = 5 * MOVES[move].beats;
      expect(Math.abs(r.reps - want), `${move} ${side} ${JSON.stringify(more)}: ${r.reps}`).toBeLessThanOrEqual(MOVES[move].beats > 1 ? 1 : 0);
      expect(r.events.filter(e => e.type === 'cue' && e.id), `${move} ${side} ${JSON.stringify(more)}`).toEqual([]);
    }
  });
  it.each(['goblet-squat', 'swing', 'press', 'row', 'deadlift', 'bell-push-up', 'reverse-lunge'])('does not count picking up the bell before a set of %s', move => { for (const seed of [1, 2, 3]) expect(show(move, sideOf(move), film(move, { reps: 4, around: 'before', seed })).reps).toBe(4); });
  // The other way round every time, as the cue asks, and behind the head the camera only guesses where the hands are: next to the ears.
  it('counts halos in both directions, with the hands out of sight behind the head', () => {
    const halos = ({ hide = null, ...o }) => { const out = []; for (let k = 0; k < 6; k++) { const one = film('halo', { ...o, reps: 1, around: false, seed: o.seed * 10 + k }).map(([b]) => b); out.push(...(k % 2 ? one.reverse() : one)); }
      return out.map((b, i) => { if (hide !== null) for (const s of ['R', 'L']) { const { wrist, shoulder, ear } = b[s]; if (wrist[1] > shoulder[1] - 0.02 && wrist[2] < shoulder[2] + 0.02) b[s].wrist = [ear[0], ear[1], ear[2], hide]; } return [b, i / 15]; }); };
    for (const view of [0, 10, 30, 45]) for (const tempo of [0.4, 1, 1.4]) for (const hide of [null, 0.1, 0.6]) for (const seed of [1, 2, 3]) {
      const r = show('halo', null, halos({ view, tempo, hide, seed })), what = JSON.stringify({ view, tempo, hide, seed }); expect(r.reps, what).toBe(6); expect(r.events.some(e => e.type === 'lost'), what).toBe(false);
    }
  });
  it('does not take other movements for halos', () => { for (const other of ['goblet-squat', 'curl', 'deadlift', 'swing', 'two-hand-row']) expect(show('halo', null, film(other, { reps: 5, view: 10 })).reps, other).toBe(0); for (const seed of [1, 2, 3]) expect(show('halo', null, film('halo', { reps: 5, view: 10, seed })).reps).toBe(5); });
  it('adds up both hands when they change in the middle of a set', () => {
    for (const move of ['snatch', 'one-hand-swing', 'press', 'row']) for (const planned of [null, 'R']) {
      const first = film(move, { side: 'R', reps: 5, around: false }), end = first.at(-1)[1] + 0.1;
      expect(show(move, planned, [...first, ...film(move, { side: 'L', reps: 4, around: false }).map(([b, t]) => [b, end + t])]).reps, move).toBe(9);
    }
  });
  it('does not count someone who stands around, walks away or does something else', () => {
    const still = film('goblet-squat', { reps: 1, around: false })[0][0];
    expect(show('goblet-squat', null, Array.from({ length: 200 }, (_, i) => [i % 50 > 40 ? null : still, i / 15])).reps).toBe(0);
    for (const [move, other] of [['press', 'goblet-squat'], ['goblet-squat', 'curl'], ['bell-push-up', 'press'], ['swing', 'press']]) expect(show(move, sideOf(move), film(other, { reps: 5, around: false })).reps, `${other} as ${move}`).toBe(0);
  });
  it('tells half a squat from a whole one', () => {
    const whole = film('goblet-squat', { reps: 2, around: false }), end = whole.at(-1)[1] + 0.1, half = film('goblet-squat', { reps: 3, around: false, half: 0.4 }).map(([b, t]) => [b, end + t]);
    const r = show('goblet-squat', null, [...whole, ...half, ...whole.map(([b, t]) => [b, half.at(-1)[1] + 0.1 + t])]); expect(r.reps).toBe(4); expect(r.events.filter(e => e.type === 'short').length).toBeGreaterThan(1);
  });
  // Which exercise it is instead does not matter. Movements on the floor are left out: half of the body is hidden there.
  const lostAt = r => r.events.filter(e => e.type === 'lost').length, first = (move, looks) => { const c = coach(move, sideOf(move)); for (const [b, t] of looks) if (c.see(b, t).some(e => e.type === 'lost')) return t; return null; };
  it.each([['goblet-squat', 'curl'], ['goblet-squat', 'press'], ['press', 'goblet-squat'], ['press', 'deadlift'], ['swing', 'press'], ['row', 'goblet-squat'], ['deadlift', 'curl'], ['curl', 'goblet-squat']])('says so when someone asked for %s does %s', (move, other) => {
    for (const seed of [1, 2]) { const at = first(move, film(other, { reps: 10, view: 45, around: 'before', seed })); expect(at).toBeGreaterThan(3.7 + 5); expect(at).toBeLessThan(35); }
  });
  it('gives people time: getting the bell, walking about or a few tries are not wrong yet', () => {
    for (const move of COUNTED) for (const seed of [1, 2]) {
      const start = film(move, { reps: 1, seed }), end = start.at(-1)[1] + 0.1; expect(lostAt(show(move, sideOf(move), [...start, ...start.map(([b, t]) => [b, end + t])])), move).toBe(0);
      const other = move === 'press' ? 'goblet-squat' : 'press'; expect(lostAt(show(move, sideOf(move), film(other, { reps: 2, seed, around: 'before' }))), move).toBe(0);
    }
    // In place, legs in turn, two steps a second, for twenty seconds.
    const still = film('goblet-squat', { reps: 1, around: false })[0][0], legs = (b, t) => { const out = structuredClone(b); for (const [s, k] of [['R', 0], ['L', Math.PI]]) { const up = Math.max(0, Math.sin(t * 2 * Math.PI + k)); out[s].knee[0] += 0.25 * up; out[s].ankle[0] -= 0.15 * up; out[s].ankle[1] += 0.2 * up; } return out; };
    for (const move of ['press', 'swing', 'goblet-squat', 'row']) expect(lostAt(show(move, sideOf(move), Array.from({ length: 300 }, (_, i) => [legs(still, i / 15), i / 15]))), move).toBe(0);
  });
  it.each(COUNTED)('never calls %s the wrong exercise', move => {
    for (const [seed, more] of [{ view: 45 }, { view: 90 }, { view: 10 }, { tempo: 1.3, size: 1.1 }, { tempo: 0.4 }, { noise: 0.03 }].entries()) expect(lostAt(show(move, sideOf(move), film(move, { reps: 6, seed: seed + 1, ...more }))), `${move} ${JSON.stringify(more)}`).toBe(0);
  });
  it('blames the end that was missed by more', () => {
    // Up to the top, or nearly, but never far down: that lacks depth, wherever it turned back. The first look finds this person at the lowest point.
    const see = follow({ pace: 3 }), seen = []; let t = 0; for (const at of [0.42, 0.5, 0.65, 0.8, 0.92, 0.93, 0.85, 0.7, 0.55, 0.42, 0.42, 0.6, 0.8, 0.92, 0.8, 0.6, 0.42]) { const r = see(at, 0.5, t += 0.2); if (r && 'short' in r) seen.push(r.end); }
    expect(seen).toEqual(['low', 'low']);
    const low = follow({ pace: 3 }), other = []; t = 0; for (const at of [0, 0.2, 0.4, 0.5, 0.4, 0.2, 0, 0.2, 0.5, 0.2, 0]) { const r = low(at, 0.5, t += 0.2); if (r && 'short' in r) other.push(r.end); } expect(other).toEqual(['high', 'high']);
  });
  it('says when a set is over: after the last repetition, not in the middle of it', () => {
    const c = coach('goblet-squat'); let over = null, last = null; for (const [b, t] of film('goblet-squat', { reps: 6, around: false })) { if (c.see(b, t).some(e => e.type === 'rep' && e.n === 5)) last = t; if (over === null && c.over(5, t)) over = t; }
    expect(over).toBeGreaterThan(last); expect(over - last).toBeLessThan(2.5);
  });
  it('measures the tempo and notices when it drops', () => {
    const quick = film('swing', { reps: 9, around: false, tempo: 1 }), end = quick.at(-1)[1] + 0.1, r = show('swing', null, [...quick, ...film('swing', { reps: 6, around: false, tempo: 0.67 }).map(([b, t]) => [b, end + t])]);
    expect(r.secs).toBeCloseTo(plan('swing').pace, 0); expect(r.slower).toBeGreaterThan(0.2);
  });
});

describe('form', () => {
  it('only checks movements that exist, with words for each', () => { for (const [id, c] of Object.entries(CHECKS)) { expect(c.say && c.text, id).toBeTruthy(); for (const m of c.for) { expect(MOVES[m], m).toBeDefined(); expect(watches(m) && spot(m), m).toBeTruthy(); } } });
  it('finds nothing wrong with the figures themselves', () => { for (const m of list('lift')) { const c = coach(m.id, sideOf(m.id)); for (let t = 0; t < duration(m.frames) * 4; t += 1 / 15) c.see(fromFigure(pose(m.frames, t)), t); expect(c.report().cues, m.id).toEqual({}); } });
  const side = { view: 90, around: false, reps: 6, noise: 0.01 };
  const says = (move, looks) => show(move, sideOf(move), looks).events.filter(e => e.type === 'cue').map(e => e.id);
  // Each mistake on each movement it is listed for, from where the app tells people to stand. This is what keeps the list on the page honest.
  const PAIRS = Object.entries(CHECKS).flatMap(([id, c]) => c.for.map(move => [id, move]));
  it.each(PAIRS)('notices %s on %s, and says so', (id, move) => {
    const much = id === 'line' ? 0.8 : id === 'hinge' && ['high-pull', 'snatch'].includes(move) ? 0.7 : 1; // more than that does not look like the movement any more, and is not counted
    let seen = 0, all = 0, said = 0;
    for (const side of MOVES[move].sides === 2 ? ['R', 'L'] : [null]) for (const seed of [1, 2]) {
      const r = show(move, side, film(move, { side: side ?? 'R', view: there(move), reps: 6, around: false, seed, spoil: wrong(id, move, side ?? 'R', much) })), judged = r.events.filter(e => e.type === 'judged' || e.type === 'held');
      all += counts(move) ? judged.length : 3; seen += judged.filter(e => e.faults.includes(id)).length; said += r.events.some(e => e.type === 'cue' && e.id === id) ? 1 : 0;
    }
    expect(all).toBeGreaterThan(5); expect(seen / all).toBeGreaterThan(0.6); expect(said).toBeGreaterThan(0);
  });
  // In slow lifts the recordings shake about half as much as the made-up camera. With that much, an arm that stops at 117 degrees must not get through.
  it.each(CHECKS.lock.for)('notices an arm that is not quite straight on %s', move => {
    const marks = []; for (const side of MOVES[move].sides === 2 ? ['R', 'L'] : [null]) for (const seed of [1, 2]) marks.push(...show(move, side, film(move, { side: side ?? 'R', view: there(move), reps: 6, around: false, seed, noise: 0.01, spoil: wrong('lock', move, side ?? 'R', 0.875) })).events.filter(e => e.type === 'judged').map(e => e.faults.includes('lock')));
    expect(marks.length).toBeGreaterThan(8); expect(marks.filter(Boolean).length / marks.length).toBeGreaterThan(0.75);
  });
  it('promises only what it does', () => {
    for (const m of list('lift').filter(m => watches(m.id))) { expect(/what to change/.test(helps(m.id)), m.id).toBe(checksFor(m.id).length > 0); expect(/counts your reps/.test(helps(m.id)), m.id).toBe(counts(m.id)); }
    expect(helps('russian-twist')).toMatch(/can’t judge/); expect(checksFor('pullover')).toEqual(['long', 'floor', 'over', 'slow']); expect(checksFor('single-leg-deadlift')).toEqual(['tall', 'tip', 'leg']); expect(checksFor('glute-bridge')).toEqual(['bridge', 'feet']);
  });
  // The made-up camera is as shaky as the real one, so one repetition in ten may come out wrong.
  it.each(COUNTED.filter(m => checksFor(m).length))('calls %s clean when it is', move => {
    const all = []; for (const side of MOVES[move].sides === 2 ? ['R', 'L'] : [null]) for (const [seed, more] of [{}, { tempo: 1.25, size: 1.1 }, { tempo: 0.8, size: 0.88, range: 0.92 }].entries()) all.push(show(move, side, film(move, { side: side ?? 'R', view: there(move), reps: 5, around: false, seed: seed + 5, ...more })).marks);
    expect(all.join('').length, all.join(' ')).toBeGreaterThanOrEqual(4 * all.length); expect(all.join('').replaceAll('c', '').length / all.join('').length, all.join(' ')).toBeLessThan(0.1);
  });
  it('waits for someone who lifts very slowly, also on a slow computer', () => {
    for (const move of ['goblet-squat', 'deadlift', 'press', 'reverse-lunge']) for (const fps of [2.5, 5, 15]) for (const seed of [1, 2]) expect(show(move, sideOf(move), film(move, { view: there(move), reps: 4, tempo: 0.25, fps, around: false, seed })).marks, `${move} ${fps}`).toMatch(/^c{3,}$/);
  });
  it('gives its verdict right after the repetition', () => {
    let at = null, n = 0; const c = coach('goblet-squat'); for (const [b, t] of film('goblet-squat', { view: 45, reps: 6, around: false })) for (const e of c.see(b, t)) { if (e.type === 'rep') at = t; if (e.type === 'judged') { n++; expect(t - at).toBeLessThan(0.8); } }
    expect(n).toBeGreaterThan(4);
  });
  it('does not call a repetition clean that it could not see well', () => {
    const front = show('deadlift', null, film('deadlift', { view: 0, reps: 4, around: false })); expect(front.reps).toBe(4); expect(front.clean).toBe(0); expect(front.events.find(e => e.type === 'judged')).toMatchObject({ verdict: 'unsure', turn: true });
    const near = film('goblet-squat', { view: 45, reps: 4, around: false }).map(([b, t]) => [{ ...b, R: { ...b.R, knee: [...b.R.knee.slice(0, 3), 0.1], ankle: [...b.R.ankle.slice(0, 3), 0.1] }, L: { ...b.L, knee: [...b.L.knee.slice(0, 3), 0.1], ankle: [...b.L.ankle.slice(0, 3), 0.1] } }, t]);
    expect(show('goblet-squat', null, near).clean).toBe(0);
  });
  it('says why nothing is counted when someone never stands up, or never gets the arm up', () => {
    for (const [move, id] of [['goblet-squat', 'tall'], ['deadlift', 'tall'], ['press', 'lock']]) {
      const good = film(move, { view: 45, reps: 2, around: false }), end = good.at(-1)[1] + 0.1, half = film(move, { view: 45, reps: 6, around: false, spoil: bodies => { const p = plan(move).R, up = bodies.map(b => place(p, measures(b)).at), at = bodies[up.reduce((m, x, i) => (Math.abs(x - 0.38) < Math.abs(up[m] - 0.38) ? i : m), 0)]; return bodies.map((b, i) => (up[i] > 0.38 ? at : b)); } }).map(([b, t]) => [b, end + t]);
      const r = show(move, sideOf(move), [...good, ...half]), short = r.events.filter(e => e.type === 'short'); expect(r.reps, move).toBeLessThan(4); expect(short.length, move).toBeGreaterThan(2); expect(short.every(e => e.end === 'high' && e.id === id), move).toBe(true); expect(r.marks, move).toContain('h'); expect(r.cues[id], move).toBeGreaterThan(2);
    }
  });
  it('sends people where it can judge them', () => { for (const m of list('lift')) for (const id of checksFor(m.id)) expect(seenFrom(id, there(m.id)), `${id} on ${m.id}`).toBe(true); expect(spot('goblet-squat')).toBe('Turn halfway to the side'); expect(spot('row')).toBe('Turn your side to the camera'); });
  it('keeps quiet about one slip, does not nag, and says when it is better', () => {
    const bad = film('goblet-squat', { ...side, reps: 6, half: 0.56 }), end = bad.at(-1)[1] + 0.1, good = film('goblet-squat', { ...side, reps: 6 }).map(([b, t]) => [b, end + t]);
    const times = []; const c = coach('goblet-squat'); for (const [b, t] of [...bad, ...good]) for (const e of c.see(b, t)) if (e.type === 'cue') times.push([t, e.id]);
    expect(times[0][1]).toBe('depth'); expect(times.at(-1)[1]).toBe(null); for (let i = 1; i < times.length; i++) expect(times[i][0] - times[i - 1][0]).toBeGreaterThan(7);
    expect(says('goblet-squat', [...film('goblet-squat', { ...side, reps: 1, half: 0.56 }), ...film('goblet-squat', side).map(([b, t]) => [b, 3.1 + t])])).toEqual([]);
  });
  it('says nothing about what it can’t see', () => { const looks = film('press', side).map(([b, t]) => [{ ...b, R: Object.fromEntries(Object.entries(b.R).map(([k, p]) => [k, [...p.slice(0, 3), 0.1]])), L: Object.fromEntries(Object.entries(b.L).map(([k, p]) => [k, [...p.slice(0, 3), 0.1]])) }, t]), r = show('press', 'R', looks); expect(r.reps).toBe(0); expect(r.c.state.view).toBe('part'); });
  it('asks people to step back', () => { const [[body]] = film('press', side); expect(sight(null, 'press')).toBe('none'); expect(sight(body, 'press')).toBe('ok'); const near = structuredClone(body); near.R.ankle[3] = near.L.ankle[3] = 0; expect(sight(near, 'press')).toBe('part'); });
  it('has checks for most strength moves', () => { const some = list('lift').filter(m => checksFor(m.id).length); expect(some.length).toBeGreaterThan(25); });
});

describe('the model and its library', () => {
  it('is the pose model we chose', () => expect(createHash('sha256').update(readFileSync(new URL('../src/eye/model/pose_landmarker_full.task', import.meta.url))).digest('hex')).toBe('5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1'));
  // Newer versions of this library send figures about their use to Google. Do not update it without reading docs/camera.md.
  it('ships a pose library that does not call home', () => {
    const at = join(createRequire(import.meta.url).resolve('@mediapipe/tasks-vision'), '..'), files = ['vision_bundle.mjs', ...readdirSync(join(at, 'wasm')).filter(f => f.startsWith('vision_wasm_module')).map(f => `wasm/${f}`)];
    expect(files.length).toBe(3); for (const f of files) expect(readFileSync(join(at, f), 'latin1').match(/odml\.pa|googleapis\.com\/v1\/log|clearcut|google-analytics/i), f).toBe(null);
  });
});

it('knows an imitated graphics chip from a real one', () => {
  const gl = (name, info = null) => ({ RENDERER: 1, getExtension: () => info, getParameter: what => (what === (info ? 2 : 1) ? name : 'WebKit WebGL') });
  for (const name of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)', 'llvmpipe (LLVM 20.1, 256 bits)', 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)']) { expect(real(gl(name))).toBe(false); expect(real(gl(name, { UNMASKED_RENDERER_WEBGL: 2 }))).toBe(false); }
  for (const name of ['ANGLE (Intel, Mesa Intel(R) Graphics, OpenGL 4.6)', 'Adreno (TM) 740', 'Apple GPU']) expect(real(gl(name, { UNMASKED_RENDERER_WEBGL: 2 }))).toBe(true);
});
