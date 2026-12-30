// The course of a workout, without screen or sound: every function takes a state and returns { state, events }.
import { MOVES } from '../data/moves.js';
import { kept } from './chain.js';
import { measure } from './formats.js';
import { tally } from './generator.js';
import { NEED, SECTION, shift } from './turns.js';

/** Seconds a step lasts, or null when the person decides. */
export const limit = s => (s.do === 'work' ? s.window ?? s.seconds ?? null : s.seconds);
/** Where a counted breath is after `t` seconds: { say, n, full, frame }, `n` from 1 up. Null for a step without one (see `phases` in data/drills.js). */
export function breath(step, t) {
  const all = step.do === 'work' ? MOVES[step.move].phases : null; if (!all) return null;
  let at = (t + 1e-6) % all.reduce((sum, p) => sum + p.seconds, 0), i = 0; while (at >= all[i].seconds) at -= all[i++].seconds; // a hair more, so that ten tenths are a second
  const { say, seconds, full, frame } = all[i], from = all.at(i - 1).full; return { say, n: Math.floor(at) + 1, full: from + (full - from) * at / seconds, frame };
}
/** Seconds to get ready where a workout has no rest: for another movement, and with the bell in the hand. Changes of side or position take longer (NEED). */
const TURN = 10, FLIP = 5;
/**
 * A place between two sets without a rest. The player passes over it, unless
 * - the person has to change sides, get down or get up (`must`). Against a clock without a camera they take that time themselves;
 * - the camera counts and the exercise or the side changes (`turn`), so that getting into position is not taken for a repetition.
 * A rest that is too short for such a change (`shift`) gets longer.
 */
const gap = (s, seconds) => (seconds > 0 ? { ...s, do: 'rest', seconds: Math.max(seconds, NEED[s.shift] ?? 0), gap: false, short: false } : { ...s, do: 'ready', seconds: s.lead, gap: true, short: true });
const passes = (state, s) => !!s?.gap && !s.must && !(state.camera && s.turn);
export function start(workout) {
  const list = []; let past = null;
  workout.blocks.forEach((b, block) => {
    if (!b.steps.length) return;
    // From one part of the workout to the next there is a rest that nobody can miss.
    const section = past && past.kind !== b.kind ? { from: past.kind, to: b.kind } : null, move = past ? shift(past.steps.findLast(s => s.do === 'work'), b.steps[0]) : null; past = b;
    list.push({ do: 'ready', seconds: section ? SECTION : list.length ? Math.max(12, NEED[move] ?? 0) : 8, block, ...(section && { section }), ...(move && { shift: move }) });
    b.steps.forEach((s, i) => {
      const last = b.steps[i - 1], main = b.kind === 'main' && b.name !== 'Flow', between = (a, z) => { const turn = a?.do === 'work' && z?.do === 'work' && !a.window && (a.move !== z.move || a.side !== z.side), change = shift(a, z); return { turn, shift: change, must: !!change && !b.cap, lead: NEED[change] ?? (turn && a.move !== z.move && !z.flow ? TURN : FLIP) }; };
      if (s.do === 'rest') { list.push(gap({ ...s, block, plan: s.seconds, ...between(last, b.steps[i + 1]) }, s.seconds)); return; }
      if (main && last?.do === 'work' && between(last, s).turn) list.push(gap({ block, ...between(last, s) }, 0));
      if (last?.do === 'work' && s.do === 'work' && (b.kind !== 'main' || b.name === 'Flow')) { const change = shift(last, s); list.push({ do: 'ready', seconds: NEED[change] ?? (last.move === s.move ? 4 : 7), block, short: true, shift: change }); }
      list.push({ ...s, block });
    });
  });
  return { list, caps: workout.blocks.map(b => b.cap ?? null), i: 0, t: 0, inBlock: 0, total: 0, resting: false, paused: false, over: false, camera: false, log: [] };
}
const enter = (state, i, events) => {
  while (passes(state, state.list[i])) i++;
  if (i >= state.list.length) { events.push('end'); return { ...state, i: state.list.length - 1, t: 0, resting: false, over: true }; }
  const from = state.list[state.i], to = state.list[i];
  events.push(to.do === 'work' ? 'go' : to.do);
  return { ...state, i, t: 0, resting: false, rested: state.resting, eye: null, inBlock: to.do === 'ready' && !to.short ? 0 : from.block === to.block ? state.inBlock : 0 };
};
const record = state => ({ ...state, eye: null, log: [...state.log, { i: state.i, spent: Math.round(state.t * 10) / 10, ...(state.eye && { eye: state.eye }) }] });
/** Keeps what the camera saw in this step: { reps, clean, marks, secs, cues } (see eye/coach.js). */
export const saw = (state, eye) => ({ ...state, eye });
/** The marks of the whole workout so far, one letter for each repetition: a chain goes on from set to set. */
export const marks = state => state.log.map(l => l.eye?.marks ?? '').join('') + (state.eye?.marks ?? '');
/** The person is done with this step (or wants to end a rest). */
export function done(state) {
  const s = state.list[state.i], events = [];
  if (state.over) return { state, events };
  if (s.do === 'work' && !state.resting) {
    const next = record(state);
    if (s.window && state.t < s.window - 3) { events.push('rest'); return { state: { ...next, resting: true }, events }; }
    return { state: enter(next, state.i + 1, events), events };
  }
  return { state: enter(state, state.i + 1, events), events };
}
/**
 * Keeps what is known of an unfinished set: the time, or the repetitions the camera counted. How many someone did without it, nobody can tell.
 * Warm-ups and stretches only count as a whole.
 */
const partly = state => {
  const s = state.list[state.i]; if (state.over || state.resting || s.do !== 'work' || s.soft || !(s.reps ? state.eye?.reps > 0 : state.t >= 5)) return state;
  const next = record(state); return { ...next, log: next.log.map((l, k) => (k === next.log.length - 1 ? { ...l, part: true } : l)) };
};
/** Ends the workout here and keeps what was done. */
export const end = state => ({ state: { ...partly(state), eye: null, resting: false, paused: false, over: true }, events: state.over ? [] : ['end'] });
/** Where the stretches begin, or -1 when there are none ahead. */
const stretches = (state, blocks) => state.list.findIndex((s, i) => i > state.i && s.block > state.list[state.i].block && blocks[s.block].kind === 'stretch');
export const canStretch = (state, blocks) => stretches(state, blocks) > 0;
/** Leaves out the rest of the work, keeps what was done and goes on with the stretches. */
export function stretch(state, blocks) { const events = [], i = stretches(state, blocks); return state.over || i < 0 ? { state, events } : { state: enter({ ...partly(state), paused: false }, i, events), events }; }

const pausesOf = (state, kind) => state.list.filter((s, i) => s.kind === kind && (i > state.i || (i === state.i && s.do === 'rest')));
/** The rests that are still to come, or running: { kind: [shortest, longest] } as they were planned. */
export const rests = state => Object.fromEntries(['exercise', 'set', 'round'].map(k => [k, pausesOf(state, k).map(s => s.plan)]).filter(([, l]) => l.length).map(([k, l]) => [k, [Math.min(...l), Math.max(...l)]]));
/** Changes one kind of rest from here on, the running one too. `seconds` is null for what was planned. */
export const setRest = (state, kind, seconds) => ({ ...state, rest: { ...state.rest, [kind]: seconds }, list: state.list.map((s, i) => {
  if (s.kind !== kind || i < state.i) return s; const n = seconds ?? s.plan;
  return i > state.i ? gap(s, n) : s.do === 'rest' ? { ...s, seconds: n } : s;
}) });
/** Did this set follow another one without any pause? What was left of a minute is one. */
export const direct = state => { if (state.rested) return false; let i = state.i - 1; while (passes(state, state.list[i])) i--; return state.list[i]?.do === 'work'; };

/** Goes on without counting this step. */
export function skip(state) { const events = []; return state.over ? { state, events } : { state: enter(state, state.i + 1, events), events }; }
/** Back to the last work step, which will be counted again. */
export function back(state) {
  const events = [];
  let i = state.t > 3 && state.list[state.i].do === 'work' ? state.i : state.i - 1;
  while (i > 0 && state.list[i].do !== 'work') i--;
  return { state: { ...enter({ ...state, over: false }, Math.max(0, i), events), inBlock: state.inBlock, log: state.log.filter(l => l.i < i) }, events };
}
/** With so many seconds left on the clock of a block, the voice says so. */
const TO_GO = [600, 300, 120, 60];
/** Lets `dt` seconds pass. */
export function tick(state, dt) {
  const events = [];
  if (state.paused || state.over) return { state, events };
  if (dt > 20) return { state: { ...state, paused: true }, events: ['asleep'] }; // the phone slept: do not run through the workout alone
  const s = state.list[state.i], max = limit(s), cap = state.caps[s.block], counting = s.do !== 'ready' || s.short;
  const elapsed = cap && counting ? Math.min(dt, Math.max(0, cap - state.inBlock)) : dt, t = state.t + elapsed, crossed = at => state.t < at && t >= at;
  const next = { ...state, t, inBlock: state.inBlock + (counting ? elapsed : 0), total: state.total + elapsed };
  if (cap && next.inBlock >= cap) {
    let i = state.i; while (i < state.list.length && state.list[i].block === s.block) i++;
    const complete = s.do === 'work' && !state.resting && max !== null && t >= max && !s.reps;
    const saved = complete ? record({ ...next, t: max }) : partly(next);
    events.push('cap'); return { state: enter({ ...saved, inBlock: 0 }, i, events), events };
  }
  // Rounds have no end of their own, so someone has to say how long it still goes on.
  if (cap && TO_GO.some(left => state.inBlock < cap - left && next.inBlock >= cap - left)) events.push('togo');
  if (max === null) return { state: next, events };
  // A timed hold ends before the minute does. Keep the remaining time for rest.
  if (s.window && s.seconds && !state.resting && t >= s.seconds && t < max) {
    return { state: { ...record({ ...next, t: s.seconds }), t, resting: true }, events: ['rest'] };
  }
  // Someone who breathes by the count hears nothing else.
  const second = Math.floor(t + 1e-6), breathes = !state.resting && breath(s, t) !== null; if (breathes && second > Math.floor(state.t + 1e-6) && t + 1e-6 < max) events.push('breath');
  if (!breathes) for (const left of [3, 2, 1]) if (max > 4 && crossed(max - left)) events.push('count');
  // A late tick can run past the end of the step: then there is nothing left to say about it.
  const inside = t < max;
  if (inside && s.do === 'work' && !breathes && !s.window && max >= 60) for (let m = 60; m < max; m += 60) if (crossed(m)) events.push('minute');
  if (inside && s.do === 'work' && !breathes && !s.window && max >= 30 && max < 60 && crossed(max / 2)) events.push('half');
  if (t < max) return { state: next, events };
  const ended = s.do === 'work' && !state.resting ? (s.reps ? partly({ ...next, t: max }) : record({ ...next, t: max })) : next;
  return { state: enter(ended, state.i + 1, events), events };
}

/** The next work step after the current one. */
export const upcoming = state => { for (let i = state.i + 1; i < state.list.length; i++) if (state.list[i].do === 'work') return state.list[i]; return null; };
/** Share of the workout that is behind you, for the progress bar: one entry per block. */
export const progress = (state, blocks) => blocks.map((b, k) => {
  const own = state.list.map((s, i) => [s, i]).filter(([s]) => s.block === k && s.do === 'work'); if (!own.length) return 1;
  if (state.over || state.list[state.i].block > k) return 1; if (state.list[state.i].block < k) return 0;
  return state.caps[k] ? Math.min(1, state.inBlock / state.caps[k]) : own.filter(([, i]) => i < state.i).length / own.length;
});

/** What the camera saw, per movement: sets add up, the tempo is the one of the middle set. */
function looks(did) {
  const out = new Map();
  for (const { move, eye } of did) {
    if (!eye || (!eye.reps && !Object.keys(eye.cues).length)) continue;
    const was = out.get(move) ?? { move, reps: 0, clean: 0, unsure: 0, all: [], cues: {} };
    was.reps += eye.reps; was.clean += eye.clean; was.unsure += (eye.marks ?? '').split('?').length - 1; if (eye.secs) was.all.push(eye.secs);
    for (const [id, n] of Object.entries(eye.cues)) was.cues[id] = (was.cues[id] ?? 0) + n;
    out.set(move, was);
  }
  return out.size ? [...out.values()].map(({ all, unsure, ...x }) => ({ ...x, ...(unsure && { unsure }), secs: all.sort((a, b) => a - b)[all.length >> 1] })) : undefined;
}
// Live progress and saved scores count the same completed steps, including both sides.
function roundScore(state, workout, index) {
  const steps = workout.blocks[index].steps, first = steps[0]?.round;
  const size = steps.filter(s => s.do === 'work' && s.round === first).length;
  const done = state.log.filter(l => !l.part && state.list[l.i].block === index).length;
  return size ? Math.floor(10 * done / size) / 10 : 0;
}

/** The diary stores final scores only. Compare against an even pace, never invented splits. */
export function paceFor(state, workout, best) {
  if (!best || workout.showPace === false || state.over || state.resting) return null;
  const step = state.list[state.i], block = workout.blocks[step.block];
  if (step.do !== 'work' || !(block.cap || block.test)) return null;
  const rounds = !!block.cap, elapsed = rounds ? state.inBlock : state.t, duration = block.cap ?? step.seconds;
  const scale = rounds ? 10 : 1;
  const target = Math.floor(best * scale * Math.min(1, elapsed / duration)) / scale;
  const score = rounds ? roundScore(state, workout, step.block) : state.eye?.reps ?? null;
  const delta = score === null ? null : Math.round((score - target) * scale) / scale;
  return { score, target, delta, rounds };
}

/** What was done, ready to be saved (without id and feeling). */
export function summary(state, workout) {
  const did = state.log.map(l => ({ ...state.list[l.i], spent: l.spent, eye: l.eye, part: l.part })), blockDone = kind => {
    const all = state.list.filter(s => s.do === 'work' && workout.blocks[s.block].kind === kind).length;
    return all > 0 && did.filter(s => workout.blocks[s.block].kind === kind).length >= all * 0.7;
  };
  const runs = kept(marks(state)), capped = workout.blocks.findIndex(b => b.cap), soft = workout.format === 'recover';
  const score = capped >= 0 ? roundScore(state, workout, capped) : undefined;
  return {
    seconds: Math.max(1, Math.round(state.total)), bell: workout.bell, format: workout.format, title: workout.title, seed: workout.seed, minutes: workout.minutes, picks: workout.picks, score,
    warmed: soft ? false : blockDone('warm'), stretched: soft ? did.length >= state.list.filter(s => s.do === 'work').length * 0.7 : blockDone('stretch'),
    items: tally(did.map(s => (s.seconds != null ? { ...s, seconds: s.window ? (s.part ? Math.min(s.spent, s.seconds) : s.seconds) : s.spent, counted: s.eye?.reps || undefined } : s.part ? { ...s, reps: s.eye.reps } : s))), seen: looks(did), ...(runs.length && { chains: runs }),
  };
}
/** Fills in the counted repetitions of a challenge. */
export const withCount = (session, workout, n) => ({ ...session, score: n, items: session.items.map(i => (i.move === workout.picks[0] ? { ...i, reps: n } : i)) });
export { MOVES, measure };
