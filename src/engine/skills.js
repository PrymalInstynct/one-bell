// Which movements someone may get in a workout, and how many repetitions.
import { MOVES } from '../data/moves.js';

/** Highest tier that is open from the start, for each kind of starter. */
export const LEVELS = { new: { name: 'New to it', tier: 1 }, some: { name: 'Some practice', tier: 2 }, solid: { name: 'Confident', tier: 3 }, expert: { name: 'Very experienced', tier: 4 } };
/** Workouts with each required movement before the next one opens. */
export const PRACTICE = 3;

/** Number of workouts in which each movement was done. */
export function practice(sessions) {
  const out = {};
  for (const s of sessions) for (const id of new Set((s.items ?? []).map(i => i.move))) out[id] = (out[id] ?? 0) + 1;
  return out;
}
/** `open`, or what is still missing: [{ id, done }]. */
export function unlock(id, profile, done) {
  const m = MOVES[id], tier = LEVELS[profile.level]?.tier ?? 1;
  const own = m.kind !== 'lift' || m.tier <= tier || profile.knows?.includes(id) || (done[id] ?? 0) > 0;
  const missing = own ? [] : m.after.map(a => ({ id: a, done: Math.min(PRACTICE, done[a] ?? 0) })).filter(a => a.done < PRACTICE && !profile.knows?.includes(a.id));
  // A movement without requirements above the starting tier opens after a handful of workouts.
  const total = Object.values(done).length ? Math.max(...Object.values(done)) : 0;
  const waiting = !own && !m.after.length && total < PRACTICE;
  return { open: own || (!missing.length && !waiting), missing, waiting };
}
export const careful = (m, profile) => m.avoid.some(a => profile.avoid?.includes(a));
/** The movements someone can be given. */
export function allowed(profile, sessions, kind = 'lift') {
  const done = practice(sessions);
  return Object.values(MOVES).filter(m => m.kind === kind && !careful(m, profile) && !profile.hidden?.includes(m.id) && unlock(m.id, profile, done).open);
}

const STEP = { easy: 2, good: 1, hard: -2 };
/** Repetitions (or seconds) per set and side. They climb with every workout that went well, and step back after a hard one. */
export function target(m, bell, sessions) {
  const [lo, hi] = m.reps, unit = Math.max(1, Math.round((hi - lo) / 6));
  let now = lo + (hi - lo) * 0.3, tries = 0;
  for (const s of [...sessions].sort((a, b) => a.ended - b.ended)) {
    if (s.bell !== bell || !s.items?.some(i => i.move === m.id)) continue;
    now = Math.max(lo * 0.7, Math.min(hi, now + (STEP[s.feel] ?? 0) * unit)); tries++;
  }
  const round = m.unit === 'seconds' ? Math.round(now / 5) * 5 : Math.round(now);
  return { amount: Math.max(1, round), top: now >= hi && tries > 2 };
}
/** True when most movements with this bell are at the top of their range. */
export function heavier(profile, bell, sessions) {
  const recent = sessions.filter(s => s.bell === bell).sort((a, b) => b.ended - a.ended).slice(0, 6);
  const ids = [...new Set(recent.flatMap(s => (s.items ?? []).map(i => i.move)))].filter(id => MOVES[id]?.kind === 'lift');
  return recent.length >= 4 && ids.length >= 4 && ids.filter(id => target(MOVES[id], bell, sessions).top).length >= ids.length * 0.6;
}
