import { describe, expect, it } from 'vitest';
import { MOVES, list } from '../src/data/moves.js';
import { DAY } from '../src/engine/days.js';
import { FORMATS, RESTS, TESTS, total } from '../src/engine/formats.js';
import { build, deal, options, redeal, swap, tally } from '../src/engine/generator.js';
import { MUSCLES, hoursTo, readiness, readyFor } from '../src/engine/recovery.js';
import { allowed, careful, heavier, practice, target, unlock } from '../src/engine/skills.js';

const NOW = Date.UTC(2026, 11, 30, 18);
const who = (more = {}) => ({ level: 'new', goal: 'balance', bell: 16, bells: [16], minutes: 20, days: 3, avoid: [], ...more });
const did = (move, ago, more = {}) => ({ ended: NOW - ago * DAY, seconds: 1200, bell: 16, feel: 'good', format: 'pairs', items: [{ move, sets: 4, reps: 32, seconds: 0 }], ...more });
const steps = w => w.blocks.flatMap(b => b.steps);

describe('movement data', () => {
  it('is complete', () => {
    for (const m of Object.values(MOVES)) {
      expect(m.video?.id, m.id).toMatch(/^[\w-]{11}$/);
      expect(m.why, m.id).toBeTruthy(); expect(m.say.length, m.id).toBeGreaterThan(0);
      expect(m.frames.filter(f => f.title && f.cue).length, m.id).toBeGreaterThan(1);
      for (const k of Object.keys(m.muscles)) expect(MUSCLES, m.id).toHaveProperty(k);
      for (const a of m.after) expect(MOVES[a]?.tier, `${m.id} after ${a}`).toBeLessThanOrEqual(m.tier);
      if (m.kind === 'lift') expect(m.faults.length, m.id).toBeGreaterThan(0);
    }
    expect(list('lift').length).toBe(42);
  });
  it('lets a beginner train every pattern', () => {
    const open = new Set(allowed(who(), []).map(m => m.pattern));
    for (const p of ['hinge', 'squat', 'push', 'pull', 'carry', 'core']) expect(open).toContain(p);
  });
});

describe('recovery', () => {
  it('drops after work and comes back', () => {
    const at = d => readiness([did('goblet-squat', d)], NOW).quads;
    expect(at(0)).toBeLessThan(0.65); expect(at(1)).toBeGreaterThan(at(0)); expect(at(4)).toBeGreaterThan(0.95);
    expect(readiness([did('goblet-squat', 0)], NOW).triceps).toBe(1);
  });
  it('knows when a muscle is ready again', () => {
    const tired = readiness([did('goblet-squat', 0)], NOW).quads, h = hoursTo(tired);
    expect(readiness([did('goblet-squat', h / 24)], NOW).quads).toBeGreaterThanOrEqual(0.849); expect(hoursTo(0.9)).toBe(0);
  });
  it('keeps yesterday’s muscles out of the next workout', () => {
    const legs = [did('goblet-squat', 0.8, { feel: 'hard' }), did('reverse-lunge', 0.8, { feel: 'hard' }), did('split-squat', 0.8)], ready = readiness(legs, NOW);
    let squats = 0, usual = 0;
    for (let i = 0; i < 60; i++) for (const [s, add] of [[legs, () => squats++], [[], () => usual++]]) build(who(), s, { format: 'pairs', seed: `r${i}`, now: NOW }).picks.forEach(id => { if (MOVES[id].pattern === 'squat') add(); });
    expect(ready.quads).toBeLessThan(0.5); expect(squats).toBeLessThan(usual * 0.35);
    expect(readyFor(MOVES['floor-press'], ready)).toBeGreaterThan(readyFor(MOVES['goblet-squat'], ready) + 0.3);
  });
});

describe('unlocking and progress', () => {
  it('opens the swing after practising the deadlift', () => {
    const p = who();
    expect(unlock('swing', p, {}).open).toBe(false); expect(unlock('swing', p, { deadlift: 2 }).missing).toEqual([{ id: 'deadlift', done: 2 }]);
    expect(unlock('swing', p, practice([1, 2, 3].map(d => did('deadlift', d)))).open).toBe(true);
    expect(unlock('swing', who({ knows: ['swing'] }), {}).open).toBe(true); expect(unlock('snatch', who({ level: 'expert' }), {}).open).toBe(true);
  });
  it('raises reps after good workouts and lowers them after hard ones', () => {
    const m = MOVES['goblet-squat'], run = feel => target(m, 16, [5, 4, 3, 2, 1].map(d => did(m.id, d, { feel }))).amount;
    expect(run('easy')).toBeGreaterThan(run('good') - 1); expect(run('good')).toBeGreaterThan(target(m, 16, []).amount); expect(run('hard')).toBeLessThan(target(m, 16, []).amount);
    expect(target(m, 24, [did(m.id, 1, { feel: 'easy' })]).amount).toBe(target(m, 24, []).amount);
  });
  it('suggests a heavier bell only at the top', () => {
    const ids = ['deadlift', 'goblet-squat', 'row', 'floor-press'], s = n => Array.from({ length: n }, (_, i) => did('deadlift', n - i, { feel: 'easy', items: ids.map(move => ({ move, sets: 3, reps: 30 })) }));
    expect(heavier(who(), 16, s(2))).toBe(false); expect(heavier(who(), 16, s(9))).toBe(true);
  });
});

describe('generator', () => {
  const people = [who(), who({ level: 'some', goal: 'strength' }), who({ level: 'solid', goal: 'fitness', avoid: ['knee'] }), who({ level: 'expert', goal: 'muscle', avoid: ['shoulder', 'back'] }), who({ avoid: ['knee', 'shoulder', 'back', 'wrist'] })];
  for (const minutes of [10, 20, 30, 45]) for (const [n, p] of people.entries()) it(`deals three sound workouts: ${minutes} minutes, person ${n + 1}`, () => {
    const past = [did('deadlift', 1), did('goblet-squat', 2), did('row', 3), did('deadlift', 4), did('deadlift', 6)];
    const open = new Set(allowed(p, past).map(m => m.id));
    for (let i = 0; i < 12; i++) {
      const cards = deal(p, past, { minutes, seed: `d${i}`, now: NOW });
      expect(cards.length).toBe(3); expect(new Set(cards.map(c => c.format)).size).toBe(3);
      for (const w of cards) {
        const all = steps(w);
        expect(w.picks.length).toBeGreaterThan(1); expect(new Set(w.picks).size).toBe(w.picks.length);
        for (const s of all) {
          if (s.do === 'rest') { if (s.seconds !== 0) expect(s.seconds).toBeGreaterThan(5); continue; }
          const m = MOVES[s.move]; expect(careful(m, p), `${w.format} ${s.move}`).toBe(false);
          if (m.kind === 'lift') expect(open.has(m.id), `${w.format} ${s.move}`).toBe(true);
          expect(s.reps ?? s.seconds).toBeGreaterThan(0); expect(!!s.side).toBe(m.sides === 2);
        }
        const wish = (w.role === 'Short on time' ? 8 : w.minutes) * 60;
        expect(w.seconds / wish, `${w.format} ${minutes}`).toBeGreaterThan(0.55); expect(w.seconds / wish, `${w.format} ${minutes}`).toBeLessThan(1.4);
      }
    }
  });
  it('covers every format, with both sides worked equally', () => {
    const p = who({ level: 'expert' });
    for (const format of Object.keys(FORMATS)) for (let i = 0; i < 15; i++) {
      const w = build(p, [], { format, minutes: Math.min(25, FORMATS[format].max ?? 25), seed: `f${i}`, now: NOW }), sides = {};
      for (const s of steps(w)) if (s.side) { sides[s.move] ??= { L: 0, R: 0 }; sides[s.move][s.side] += s.reps ?? s.seconds; }
      for (const [id, x] of Object.entries(sides)) expect(x.L, `${format} ${id}`).toBe(x.R);
      expect(tally(steps(w)).every(x => x.sets > 0)).toBe(true);
    }
  });
  it('keeps the classic swings balanced with matching round counts', () => {
    for (let i = 0; i < 20; i++) {
      const w = build(who({ level: 'expert' }), [], { format: 'classic', minutes: 20, seed: `classic-${i}`, now: NOW });
      const swing = w.blocks.filter(b => b.kind === 'main').flatMap(b => b.steps).filter(s => s.do === 'work' && s.move === w.picks[0]);
      expect(swing.filter(s => s.side === 'L').length).toBe(swing.filter(s => s.side === 'R').length);
      expect(swing.filter(s => s.side === 'L').reduce((n, s) => n + (s.reps ?? s.seconds), 0)).toBe(swing.filter(s => s.side === 'R').reduce((n, s) => n + (s.reps ?? s.seconds), 0));
      expect(new Set(swing.map(s => s.rounds)).size).toBe(1);
      expect(Math.max(...swing.map(s => s.round))).toBe(swing[0].rounds);
      expect(new Set(swing.map(s => s.round)).size).toBe(swing[0].rounds);
    }
  });
  it('offers the easy day when no lifts are available', () => {
    const p = who({ hidden: Object.values(MOVES).filter(m => m.kind === 'lift').map(m => m.id) });
    expect(allowed(p, [])).toEqual([]);
    const cards = deal(p, [], { minutes: 20, seed: 'no-lifts', now: NOW });
    expect(cards).toHaveLength(1); expect(cards[0]).toMatchObject({ format: 'recover', role: 'Easy day' });
  });
  it('is repeatable and varied', () => {
    const p = who(), one = seed => deal(p, [], { seed, now: NOW });
    expect(one('a')).toEqual(one('a'));
    const all = Array.from({ length: 30 }, (_, i) => one(`v${i}`)).flat();
    expect(new Set(all.map(w => w.format)).size).toBeGreaterThan(6); expect(new Set(all.flatMap(w => w.picks)).size).toBeGreaterThan(18);
  });
  it('does not repeat the last format right away', () => {
    const w = options(who(), [did('row', 1, { format: 'pairs' })], { minutes: 20, now: NOW, seed: 'o' });
    expect(w.find(o => o.id === 'pairs').weight).toBeLessThan(w.find(o => o.id === 'intervals').weight * 0.3);
  });
  it('offers an easy day first after a workout today', () => {
    expect(deal(who(), [did('goblet-squat', 0.1)], { seed: 't', now: NOW })[0].format).toBe('recover');
  });
  it('swaps one movement and keeps the others', () => {
    const p = who({ level: 'solid' });
    for (const format of ['pairs', 'intervals', 'cards', 'emom']) {
      const w = build(p, [], { format, seed: 'swap', now: NOW }), id = w.picks[1], next = swap(p, [], w, id, NOW);
      expect(next.picks).not.toContain(id); expect(next.picks.filter((x, i) => i !== 1)).toEqual(w.picks.filter((x, i) => i !== 1)); expect(MOVES[next.picks[1]].pattern).toBe(MOVES[id].pattern);
      expect(steps(next).some(s => s.move === id && !s.soft)).toBe(false);
    }
  });
  describe('rests people choose', () => {
    const p = who({ level: 'expert' }), at = (format, rest, more = {}) => build({ ...p, ...more }, [], { format, minutes: Math.min(20, FORMATS[format].max ?? 20), seed: 'rest', now: NOW, rest });
    const rests = w => steps(w).filter(s => s.do === 'rest' && s.seconds > 0).map(s => s.seconds), works = w => steps(w).filter(s => s.do === 'work').length;
    /** The rests every format has. */
    const HAS = { pairs: ['exercise', 'round'], ladder: ['exercise', 'round', 'set'], emom: [], intervals: ['exercise', 'round'], tabata: ['exercise', 'set'], density: [], complex: ['round', 'set'], countdown: ['exercise', 'round'], cards: ['exercise', 'round'], classic: ['exercise', 'set'], snack: ['exercise', 'round'], recover: [] };
    for (const format of Object.keys(FORMATS)) it(`fit ${format}`, () => {
      const usual = at(format), kinds = Object.keys(usual.auto).sort(); expect(kinds).toEqual(HAS[format]); expect(!!FORMATS[format].clock).toBe(['emom', 'density'].includes(format));
      const all = at(format, { exercise: 21, set: 22, round: 23 }), found = [...new Set(rests(all))].sort(); expect(found).toEqual(kinds.map(k => ({ exercise: 21, set: 22, round: 23 })[k]).sort());
      expect(all.picks).toEqual(usual.picks); expect(all.auto).toEqual(usual.auto);
      const none = at(format, { exercise: 0, set: 0, round: 0 }); expect(rests(none)).toEqual([]); expect(none.blocks.map(b => new Set(b.steps.filter(s => s.do === 'work').map(s => s.move)))).toEqual(usual.blocks.map(b => new Set(b.steps.filter(s => s.do === 'work').map(s => s.move))));
      for (const w of [all, none]) for (const b of w.blocks.filter(b => b.kind === 'main')) { expect(b.steps[0].do).toBe('work'); b.steps.forEach((s, i) => expect(s.do === 'rest' && b.steps[i + 1]?.do === 'rest').toBe(false)); }
      expect(all.blocks.filter(b => b.kind === 'main').at(-1).steps.at(-1).do).toBe('work');
    });
    it('come where their name says', () => {
      const b = at('pairs', { exercise: 21, round: 23 }).blocks[1].steps;
      b.forEach((s, i) => { if (s.do !== 'rest' || !b[i + 1]) return; expect(b[i - 1].move).not.toBe(b[i + 1].move); expect(s.seconds).toBe(b[i + 1].round > b[i - 1].round ? 23 : 21); });
      expect(b.at(-1)).toMatchObject({ do: 'rest', seconds: 21, kind: 'exercise' }); // on to the next pair
      const t = at('tabata', { exercise: 21, set: 22 }).blocks[1].steps; expect(t.filter(s => s.seconds === 22)).toHaveLength(7); expect(t.at(-1).seconds).toBe(21);
    });
    it('leave room for fewer rounds when they are long, and more when they are short', () => { for (const format of ['pairs', 'intervals', 'countdown', 'cards']) expect(works(at(format, { round: 120, exercise: 60 })), format).toBeLessThan(works(at(format, { round: 5, exercise: 5 }))); });
    it('come from the settings, unless the workout has its own', () => {
      const mine = { rest: { exercise: 45, set: null } };
      expect(at('intervals', {}, mine).chosen).toEqual({ exercise: 45, round: null }); expect(at('intervals', {}, mine).blocks[1].name).toMatch(/, 45 off$/);
      expect(at('intervals', { exercise: 10 }, mine).chosen.exercise).toBe(10); expect(at('intervals', { exercise: null }, mine)).toEqual({ ...at('intervals'), rest: { exercise: null } });
    });
    it('leave the ten seconds of 20 on, 10 off alone, until someone changes this workout', () => { const mine = { rest: { set: 60 } }; expect(at('tabata', {}, mine)).toEqual(at('tabata')); expect(rests(at('tabata', { set: 15 }, mine))).toContain(15); });
    it('stay when the bell or an exercise changes', () => { const w = at('pairs', { round: 90 }), next = swap(p, [], w, w.picks[1], NOW); expect(next.rest).toEqual({ round: 90 }); expect(rests(next)).toContain(90); });
    it('have a name for every kind', () => { for (const f of Object.values(FORMATS)) for (const k of Object.keys(f.rests ?? {})) expect(RESTS).toHaveProperty(k); });
  });
  it('builds the challenges', () => { for (const id of Object.keys(TESTS)) { const w = build(who(), [], { format: `test:${id}`, seed: 'x', now: NOW }); expect(w.blocks[1].steps[0].seconds).toBe(TESTS[id].seconds); expect(total(w.blocks[0].steps)).toBeGreaterThan(100); } });
  it('opens every new hand with something else', () => {
    for (const past of [[], [did('goblet-squat', 0.1)]]) for (const minutes of [8, 20]) for (let d = 0; d < 15; d++) {
      const o = { minutes, now: NOW, seed: `r${d}` }, hand = n => deal(who(), past, { ...o, seed: `${o.seed}-${n}` })[0];
      let n = 0, w = hand(n);
      for (let k = 0; k < 6; k++) { const next = redeal(who(), past, o, n, w), x = hand(next); expect(next).toBeGreaterThan(n); expect(x.title).not.toBe(w.title); expect(x.picks).not.toEqual(w.picks); n = next; w = x; }
    }
  });
});
