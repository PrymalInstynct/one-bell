import { describe, expect, it } from 'vitest';
import { build } from '../src/engine/generator.js';
import { FORMATS } from '../src/engine/formats.js';
import { MOVES } from '../src/data/moves.js';
import { duration, pose } from '../src/figure/solve.js';
import { announce } from '../src/voice/lines.js';
import { back, breath, canStretch, direct, done, end, limit, marks, progress, rests, saw, setRest, skip, start, stretch, summary, tick, upcoming, withCount } from '../src/engine/player.js';
import { NEED, SECTION, shift, shifting } from '../src/engine/turns.js';

const who = { level: 'expert', goal: 'balance', bell: 16, avoid: [] };
const make = (format, minutes = 12) => build(who, [], { format, minutes, seed: 'p', now: 1.8e12 });
/** Plays a whole workout like a person: rep sets take 20 seconds. */
const play = workout => {
  let state = start(workout), n = 0; const events = [];
  const take = r => { state = r.state; events.push(...r.events); };
  while (!state.over && n++ < 40000) { take(tick(state, 0.5)); const s = state.list[state.i]; if (!state.over && s.do === 'work' && !state.resting && s.reps && state.t >= 20) take(done(state)); }
  return { state, events };
};

describe('player', () => {
  for (const format of [...Object.keys(FORMATS), 'test:swing-5']) it(`plays ${format} to the end`, () => {
    const w = make(format, FORMATS[format]?.max ? 12 : 20), { state, events } = play(w), s = summary(state, w);
    expect(state.over).toBe(true); expect(events.at(-1)).toBe('end'); expect(s.seconds).toBeGreaterThan(120); expect(s.stretched).toBe(true); expect(s.items.length).toBeGreaterThan(0);
    if (format !== 'recover') { expect(s.warmed).toBe(true); expect(s.items.map(i => i.move).sort()).toEqual([...w.picks].sort()); }
    if (format === 'density') { expect(events).toContain('cap'); expect(s.score).toBeGreaterThan(1); }
    expect(progress(state, w.blocks).every(x => x === 1)).toBe(true);
  });
  it('says nothing about a step that a late tick has already ended', () => {
    let late = 0;
    for (const format of Object.keys(FORMATS)) {
      const w = make(format); let state = start(w);
      while (!state.over) {
        const s = state.list[state.i], max = limit(s);
        // From just before halfway, or before the last full minute, to past the end.
        const from = s.do !== 'work' || s.window || max < 30 ? null : max < 60 ? max / 2 - 0.05 : Math.ceil(max / 60 - 1) * 60 - 0.05;
        if (from > 0 && max - from < 19) {
          const r = tick({ ...state, t: from }, max - from + 0.1); late++;
          expect(r.state.over || r.state.i > state.i).toBe(true); expect(r.events).not.toContain('half'); expect(r.events).not.toContain('minute');
          for (const e of r.events) expect(() => announce(e, r.state, w.blocks)).not.toThrow();
        }
        state = skip(state).state;
      }
    }
    expect(late).toBeGreaterThan(0);
  });
  it('plays without any rest', () => { for (const format of Object.keys(FORMATS)) { const w = build(who, [], { format, minutes: 12, seed: 'p', now: 1.8e12, rest: { exercise: 0, set: 0, round: 0 } }), { state } = play(w); expect(state.list.some(s => s.do === 'rest')).toBe(false); expect(summary(state, w).items.map(i => i.move).sort(), format).toEqual(summary(play(make(format)).state, make(format)).items.map(i => i.move).sort()); } });
  it('rests as long as the person chose', () => { const w = build(who, [], { format: 'pairs', minutes: 12, seed: 'p', now: 1.8e12, rest: { round: 90 } }); let state = start(w); while (state.list[state.i].seconds !== 90) state = skip(state).state; const i = state.i; for (let t = 0; t < 89; t++) state = tick(state, 1).state; expect(state.i).toBe(i); expect(tick(state, 1).state.i).toBe(i + 1); });
  it('waits for the person on rep sets and moves on by itself on timed ones', () => {
    let state = start(make('pairs')); while (!state.list[state.i].reps) state = skip(state).state;
    const i = state.i; for (let k = 0; k < 40; k++) state = tick(state, 10).state;
    expect(state.i).toBe(i); expect(limit(state.list[i])).toBe(null); expect(done(state).state.i).toBe(i + 1);
  });
  it('turns the rest of the minute into rest', () => {
    let state = start(make('emom')); while (state.list[state.i].window !== 60 || !state.list[state.i].reps) state = skip(state).state;
    const i = state.i; state = done(tick(state, 15).state).state;
    expect(state).toMatchObject({ i, resting: true }); expect(state.log.at(-1)).toEqual({ i, spent: 15 });
    for (let k = 0; k < 5; k++) state = tick(state, 9).state;
    expect(state.i).toBe(i + 1); expect(state.log.filter(l => l.i === i)).toHaveLength(1);
  });
  it('expires a rep window without guessing reps, and keeps camera counts as partial credit', () => {
    const w = make('emom'); let base = start(w);
    while (base.list[base.i].do !== 'work' || base.list[base.i].window !== 60 || !base.list[base.i].reps) base = skip(base).state;
    let noCamera = base; for (let n = 0; n < 6; n++) noCamera = tick(noCamera, 10).state;
    expect(noCamera.i).toBeGreaterThan(base.i);
    expect(noCamera.log.some(l => l.i === base.i)).toBe(false);
    let counted = saw(base, { reps: 6, clean: 5, marks: 'ccccc?', secs: 2, cues: {} }); for (let n = 0; n < 6; n++) counted = tick(counted, 10).state;
    expect(counted.log.find(l => l.i === base.i)).toMatchObject({ part: true, eye: { reps: 6 } });
    expect(summary(counted, w).items.some(i => i.move === base.list[base.i].move && i.reps === 6)).toBe(true);
  });
  it('rests for the remainder of a 60 second window after 30 seconds of timed work', () => {
    const w = { format: 'test', bell: 16, minutes: 1, seed: 'window', title: 'Window', picks: ['swing'], blocks: [{ kind: 'main', name: 'Main', steps: [{ do: 'work', move: 'swing', side: null, seconds: 30, window: 60 }] }] };
    let state = start(w); state = tick(state, 8).state; // initial ready step
    let on = tick(state, 15); on = tick(on.state, 15);
    expect(on.state).toMatchObject({ i: 1, t: 30, resting: true }); expect(on.events).toEqual(['rest']);
    let ended = tick(on.state, 15); ended = tick(ended.state, 15);
    expect(ended.state.over).toBe(true); expect(ended.state.log.find(l => l.i === 1).spent).toBe(30);
  });
  it('caps a partial camera set without counting it as a completed round', () => {
    const w = { format: 'density', bell: 16, minutes: 1, seed: 'cap', title: 'Cap', picks: ['swing'], blocks: [{ kind: 'main', name: 'Main', cap: 20, steps: [1, 1].map(round => ({ do: 'work', move: 'swing', side: null, reps: 8, round })) }] };
    let state = start(w); state = tick(state, 8).state; state = done(tick(state, 5).state).state;
    state = saw(state, { reps: 3, clean: 3, marks: 'ccc', secs: 2, cues: {} });
    const capped = tick(state, 15);
    expect(capped.events).toContain('cap'); expect(capped.state.over).toBe(true);
    const result = summary(capped.state, w);
    expect(result.score).toBe(0.5); expect(result.items[0].reps).toBe(11); expect(result.items[0].sets).toBeGreaterThan(1);
  });
  it('says how long as many rounds as possible still goes on', () => {
    const w = make('density', 20), main = w.blocks.findIndex(b => b.cap), { cap } = w.blocks[main], said = []; let state = start(w);
    while (state.list[state.i].block !== main || state.list[state.i].do !== 'work') state = skip(state).state;
    for (let t = 0; t < cap + 5 && state.list[state.i]?.block === main; t++) { const r = tick(state, 1); if (r.events.includes('togo')) said.push(announce('togo', r.state, w.blocks)); state = t % 40 === 39 && r.state.list[r.state.i].do === 'work' && r.state.list[r.state.i].block === main ? done(r.state).state : r.state; }
    expect(cap).toBeGreaterThan(300); expect(said).toEqual(['10 minutes to go', '5 minutes to go', '2 minutes to go', '1 minute to go'].slice(cap > 600 ? 0 : 1));
  });
  it('pauses instead of racing ahead after the phone slept', () => { const r = tick(start(make('intervals')), 300); expect(r.state.paused).toBe(true); expect(r.state.i).toBe(0); expect(tick(r.state, 1).state).toBe(r.state); });
  it('goes back and counts the set again', () => {
    let state = start(make('pairs')); while (!state.list[state.i].reps) state = skip(state).state;
    const i = state.i; state = done(state).state; expect(state.log).toHaveLength(1); state = back(state).state; expect(state.i).toBe(i); expect(state.log).toHaveLength(0);
  });
  it('does not count skipped sets', () => { let state = start(make('pairs')); while (!state.over) state = skip(state).state; expect(summary(state, make('pairs'))).toMatchObject({ items: [], warmed: false, stretched: false }); });
  it('knows what comes next', () => { const s = start(make('pairs')); expect(upcoming(s).do).toBe('work'); expect(upcoming({ ...s, i: s.list.length - 1 })).toBe(null); });
  it('keeps what the camera saw in each set', () => {
    const w = make('pairs'), look = (reps, clean, secs, cues = {}) => ({ reps, clean, secs, cues }); let state = start(w), sets = 0;
    while (!state.over) { const s = state.list[state.i]; if (s.do === 'work' && s.reps && sets < 2 && (!sets || s.move === state.list[state.log.find(l => l.eye).i].move)) { sets++; state = done(saw(tick(state, 9).state, sets === 1 ? look(8, 6, 2.1, { depth: 2 }) : look(8, 7, 2.5, { depth: 1, tall: 1 }))).state; } else state = skip(state).state; }
    const { seen, items } = summary(state, w); expect(seen).toEqual([{ move: items[0].move, reps: 16, clean: 13, secs: 2.5, cues: { depth: 3, tall: 1 } }]);
  });
  it('keeps the chains of clean reps, across sets and rests', () => {
    const w = make('pairs'); let state = start(w), n = 0; const sets = ['cccc', 'cc?c', 'cxcc', 'ccchc']; const eye = m => ({ reps: m.replace('h', '').length, clean: m.split('c').length - 1, marks: m, secs: 2, cues: {} });
    while (!state.over) { const s = state.list[state.i]; if (s.do === 'work' && s.reps && !state.resting && n < sets.length) { const now = saw(tick(state, 9).state, eye(sets[n++])); expect(marks(now)).toBe(sets.slice(0, n).join('')); state = done(now).state; expect(marks(state)).toBe(sets.slice(0, n).join('')); } else state = skip(state).state; }
    const s = summary(state, w); expect(s.chains).toEqual([8, 5]); expect(s.seen.reduce((sum, x) => sum + (x.unsure ?? 0), 0)).toBe(1); expect(s.seen.every(x => !('marks' in x))).toBe(true);
  });
  it('takes a chain back with the set it came from', () => { let state = start(make('pairs')); while (!state.list[state.i].reps) state = skip(state).state; state = done(saw(state, { reps: 6, clean: 6, marks: 'cccccc', secs: 2, cues: {} })).state; expect(marks(state)).toBe('cccccc'); expect(marks(back(state).state)).toBe(''); });
  it('trusts the camera more than the clock in sets on time', () => {
    const run = eye => { const w = make('intervals'); let state = start(w); while (state.list[state.i].do !== 'work' || w.blocks[state.list[state.i].block].kind !== 'main') state = skip(state).state; if (eye) state = saw(state, eye); state = done(tick(state, 20).state).state; while (!state.over) state = skip(state).state; return summary(state, w); };
    const plain = run(null), counted = run({ reps: 7, clean: 7, secs: 2.4, cues: {} }), blind = run({ reps: 0, clean: 0, secs: null, cues: {} });
    expect(plain.seen).toBeUndefined(); expect(counted.items[0].reps).toBe(7); expect(counted.items[0].seconds).toBe(plain.items[0].seconds); expect(blind).toEqual(plain);
  });
  it('forgets what the camera saw when a set starts again', () => { let state = start(make('pairs')); while (!state.list[state.i].reps) state = skip(state).state; state = saw(state, { reps: 3, clean: 3, secs: 2, cues: {} }); expect(done(state).state.eye).toBe(null); expect(back(done(state).state).state).toMatchObject({ eye: null, log: [] }); });
  /** Skips to the first step like this. */
  const to = (state, ok) => { while (!ok(state.list[state.i])) { state = skip(state).state; if (state.over) throw new Error('never came'); } return state; };
  const main = w => s => s.do === 'work' && w.blocks[s.block].kind === 'main', eye = reps => ({ reps, clean: reps, marks: 'c'.repeat(reps), secs: 2, cues: {} });
  it('ends early and keeps every finished set', () => {
    const w = make('pairs', 20); let state = to(start(w), main(w)); const first = state.list[state.i];
    state = done(tick(state, 15).state).state; const r = end(state), s = summary(r.state, w);
    expect(r.events).toEqual(['end']); expect(r.state.over).toBe(true); expect(s.items).toHaveLength(1); expect(s.items[0]).toMatchObject({ move: first.move, reps: first.reps }); expect(s.stretched).toBe(false); expect(s.seconds).toBe(15);
    expect(end(r.state)).toEqual({ state: r.state, events: [] });
  });
  it('keeps what is known of the set it ends in, and guesses nothing', () => {
    const w = make('pairs', 20), at = tick(to(start(w), main(w)), 9).state; expect(summary(end(at).state, w).items).toEqual([]);
    const seen = summary(end(saw(at, eye(3))).state, w); expect(seen.items[0].reps).toBe(3); expect(seen.seen[0].reps).toBe(3);
    const t = make('intervals'), on = to(start(t), main(t)); expect(summary(end(tick(on, 3).state).state, t).items).toEqual([]); expect(summary(end(tick(on, 12).state).state, t).items[0].seconds).toBe(12);
    const d = make('density', 20); let lap = to(start(d), main(d)); const n = d.blocks[1].steps.filter(s => s.round === 1).length; for (let i = 0; i < n; i++) lap = done(lap).state; expect(summary(end(saw(lap, eye(1))).state, d).score).toBe(1);
    expect(summary(end(tick(start(w), 9).state).state, w)).toMatchObject({ items: [], warmed: false, stretched: false });
  });
  it('skips to the stretches, keeps the work and plays them to the end', () => {
    for (const format of ['pairs', 'density', 'emom', 'classic', 'test:swing-5']) {
      const w = make(format, 20); let state = saw(tick(to(start(w), main(w)), 9).state, eye(4)); expect(canStretch(state, w.blocks)).toBe(true);
      const r = stretch(state, w.blocks); state = r.state; expect(r.events).toEqual(['ready']); expect(w.blocks[state.list[state.i].block].kind).toBe('stretch'); expect(state.over).toBe(false); expect(canStretch(state, w.blocks)).toBe(false); expect(stretch(state, w.blocks).state).toBe(state);
      for (let n = 0; n < 5000 && !state.over; n++) state = tick(state, 0.5).state; const s = summary(state, w); expect(s.stretched, format).toBe(true); expect(s.items[0].reps, format).toBe(4);
    }
    const w = make('recover'); expect(canStretch(start(w), w.blocks)).toBe(false);
  });
  it('with a camera, never goes from one exercise or side to another without a countdown', () => {
    let bare = 0;
    for (const format of Object.keys(FORMATS)) for (const rest of [{}, { exercise: 0, set: 0, round: 0 }]) {
      const w = build(who, [], { format, minutes: 20, seed: 'p', now: 1.8e12, rest });
      for (const camera of [true, false]) {
        let state = { ...start(w), camera }, last = null;
        while (!state.over) {
          const s = state.list[state.i];
          if (s.do === 'work') { if (last && direct(state) && !last.window && (last.move !== s.move || last.side !== s.side)) { if (camera) throw new Error(`${format}: ${last.move} to ${s.move}`); bare++; if (!w.blocks[s.block].cap) expect(shift(last, s), `${format}: ${last.move} to ${s.move}`).toBe(null); } last = s; } else if (!camera) expect(!!s.gap && !s.must).toBe(false);
          state = skip(state).state;
        }
      }
    }
    expect(bare).toBeGreaterThan(0);
  });
  it('gives time to change sides, to get down and to get up, and a long rest between the parts of a workout', () => {
    const seen = new Set();
    for (const format of Object.keys(FORMATS)) for (let seed = 0; seed < 6; seed++) for (const rest of [{}, { exercise: 0, set: 0, round: 0 }]) {
      const w = build(who, [], { format, minutes: 20, seed: `t${seed}`, now: 1.8e12, rest }); let state = start(w), last = null, spent = 0, parts = 0;
      while (!state.over) {
        const s = state.list[state.i];
        if (s.do !== 'work') { spent += limit(s); if (s.section) { parts++; expect(limit(s)).toBe(SECTION); } }
        else {
          const change = shift(last, s); if (change && !(w.blocks[s.block].cap && last.block === s.block)) { seen.add(change); expect(spent, `${format}: ${last.move} to ${s.move}`).toBeGreaterThanOrEqual(NEED[change]); }
          last = s; spent = 0;
        }
        state = skip(state).state;
      }
      expect(parts, format).toBe(new Set(w.blocks.map(b => b.kind)).size - 1);
    }
    expect([...seen].sort()).toEqual(['floor', 'side', 'stand']);
  });
  it('knows a change of position', () => {
    const at = (move, side = null, more) => ({ do: 'work', move, side, ...more }), pause = seconds => ({ do: 'rest', seconds });
    expect(shift(at('swing'), at('floor-press', 'L'))).toBe('floor'); expect(shift(at('floor-press', 'L'), at('swing'))).toBe('stand'); expect(shift(at('row', 'L'), at('row', 'R'))).toBe('side'); expect(shift(at('row', 'R'), at('swing'))).toBe(null); expect(shift(null, at('swing'))).toBe(null);
    expect(shift(at('swing', null, { window: 60 }), at('floor-press', 'L'))).toBe(null); // the minute decides
    expect(shifting([at('swing'), pause(15), at('floor-press', 'L'), at('floor-press', 'R'), pause(60), at('swing')])).toBe(NEED.floor - 15 + NEED.side);
  });
  it('counts the get-ready down and then starts the set', () => {
    const w = make('density', 20); let state = to({ ...start(w), camera: true }, main(w)); state = done(state).state; const s = state.list[state.i]; expect(s).toMatchObject({ do: 'ready', gap: true });
    const i = state.i; for (let t = 1; t < s.seconds; t++) state = tick(state, 1).state; expect(state.i).toBe(i); const r = tick(state, 1); expect(r.state.i).toBe(i + 1); expect(r.events).toContain('go');
  });
  it('changes the rests that are still to come, and the running one', () => {
    const w = make('pairs', 20), secs = (state, kind) => state.list.filter(s => s.kind === kind).map(s => (s.do === 'rest' ? s.seconds : 0)); let state = start(w); expect(rests(state)).toEqual({ exercise: [15, 15], round: [60, 60] });
    state = to(state, s => s.kind === 'exercise'); state = tick(state, 10).state; const long = setRest(state, 'exercise', 40); expect(new Set(secs(long, 'exercise'))).toEqual(new Set([40])); expect(secs(long, 'round')).toEqual(secs(state, 'round')); expect(tick(long, 10).state.i).toBe(state.i);
    expect(tick(setRest(state, 'exercise', 5), 0.1).state.i).toBe(state.i + 1);
    const none = setRest(state, 'exercise', 0); let on = done(none).state; while (!on.over) { const s = on.list[on.i]; expect(s.kind === 'exercise' && !s.must).toBe(false); on = skip(on).state; }
    const again = setRest(none, 'exercise', 20); expect(new Set(secs(again, 'exercise'))).toEqual(new Set([20])); expect(secs(setRest(again, 'exercise', null), 'exercise')).toEqual(secs(state, 'exercise'));
    let later = to(done(state).state, s => s.kind === 'exercise'); later = setRest(later, 'exercise', 50); expect(secs(later, 'exercise')[0]).toBe(15); expect(rests({ ...later, i: later.list.length - 1 })).toEqual({});
  });
  it('can put in a rest where the workout had none', () => {
    const w = make('snack', 8), state = setRest(start(w), 'exercise', 25); let on = to(state, main(w)); while (on.list[on.i].do === 'work') on = done(on).state; expect(on.list[on.i]).toMatchObject({ do: 'rest', seconds: 25 }); expect(on.log.length).toBeGreaterThan(0);
  });
  it('stores the count of a challenge', () => { const w = make('test:swing-5'), s = withCount(summary(play(w).state, w), w, 123); expect(s.score).toBe(123); expect(s.items[0].reps).toBe(123); });
});

describe('box breathing', () => {
  /** Stands right before the breathing at the end of a long workout. */
  const before = () => { const w = make('pairs', 30); let state = start(w); while (upcoming(state)?.move !== 'box-breathing' || state.list[state.i].do === 'work') state = skip(state).state; return { w, state }; };
  const ROUND = ['In', '2', '3', '4', 'Hold', '2', '3', '4', 'Out', '2', '3', '4', 'Hold', '2', '3', '4'];
  /** Everything the voice says until the step is over: [text, second]. */
  const listen = (w, from, dt) => { const said = []; let state = from; const i = state.list.findIndex(s => s.move === 'box-breathing'); while (!state.over && state.i <= i) { const r = tick(state, dt); state = r.state; for (const e of r.events) if (e === 'go' || e === 'breath') said.push([announce(e, state, w.blocks), state.t]); if (r.events.some(e => ['count', 'half', 'minute'].includes(e)) && state.i === i && state.list[i].do === 'work' && state.t > 0) said.push(['something else', state.t]); } return said; };
  it.each([0.1, 0.13, 0.5])('says every phase and counts it, one word a second, in steps of %s s', dt => {
    const { w, state } = before(), said = listen(w, state, dt); expect(said.map(x => x[0])).toEqual([...ROUND, ...ROUND, ...ROUND]); said.forEach(([, t], n) => { expect(t).toBeGreaterThanOrEqual(n - 1e-6); expect(t).toBeLessThan(n + dt + 1e-6); });
  });
  it('ends with a whole round', () => { const { state } = before(), s = upcoming(state); expect(s.seconds % MOVES[s.move].phases.reduce((n, p) => n + p.seconds, 0)).toBe(0); });
  it('goes on where it was after a pause', () => {
    const { w, state } = before(); let at = state; while (at.list[at.i].do !== 'work' || at.t < 9.25) at = tick(at, 0.1).state; at = tick({ ...at, paused: true }, 10).state; expect(breath(at.list[at.i], at.t)).toMatchObject({ say: 'Out', n: 2 });
    expect(listen(w, { ...at, paused: false }, 0.1).map(x => x[0]).slice(0, 4)).toEqual(['3', '4', 'Hold', '2']);
  });
  it('moves the figure with the words: the hands rise while breathing in and sink while breathing out', () => {
    const { frames, phases } = MOVES['box-breathing'], up = t => pose(frames, t).handR.grip.y, step = { do: 'work', move: 'box-breathing' }; expect(duration(frames)).toBe(phases.reduce((n, p) => n + p.seconds, 0));
    for (let t = 0; t < 16; t++) { const way = up(t + 0.9) - up(t + 0.1), { say } = breath(step, t); if (say === 'In') expect(way, `${t}`).toBeGreaterThan(0); else if (say === 'Out') expect(way, `${t}`).toBeLessThan(0); else expect(way, `${t}`).toBeCloseTo(0, 6); }
  });
  it('leaves every other movement alone', () => { for (const m of Object.values(MOVES)) if (m.id !== 'box-breathing') expect(breath({ do: 'work', move: m.id }, 3), m.id).toBe(null); });
});
