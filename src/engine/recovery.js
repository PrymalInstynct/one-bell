// An estimate of how rested each muscle is, from the workouts of the past days.
// Every set adds fatigue to the muscles it uses; half of it is gone after about a day.
import { MOVES } from '../data/moves.js';

export const MUSCLES = {
  quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves', adductors: 'Inner thighs', hipflexors: 'Hip flexors',
  lowerback: 'Lower back', abs: 'Abs', obliques: 'Waist', lats: 'Lats', upperback: 'Upper back', chest: 'Chest',
  shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms and grip',
};
export const FEEL = { easy: 0.75, good: 1, hard: 1.35 };
const HALF_LIFE = 24 * 3600e3, FULL = 3.8;

/** Fatigue that one session adds to each muscle. */
export function loads(session) {
  const out = {};
  for (const item of session.items ?? []) {
    const m = MOVES[item.move];
    if (!m || m.kind !== 'lift') continue;
    const effort = (item.sets ?? 1) * m.strain * (FEEL[session.feel] ?? 1);
    for (const [muscle, part] of Object.entries(m.muscles)) out[muscle] = (out[muscle] ?? 0) + effort * part;
  }
  return out;
}
/** Readiness of every muscle, 0..1. */
export function readiness(sessions, now = Date.now()) {
  const tired = Object.fromEntries(Object.keys(MUSCLES).map(m => [m, 0]));
  for (const s of sessions) {
    const age = now - s.ended;
    if (age < 0 || age > 10 * HALF_LIFE) continue;
    const left = 0.5 ** (age / HALF_LIFE);
    for (const [m, load] of Object.entries(loads(s))) tired[m] += load * left;
  }
  return Object.fromEntries(Object.entries(tired).map(([m, x]) => [m, Math.exp(-x / FULL)]));
}
/** How ready the body is for one movement: its muscles, weighted by how hard they work. The weakest link counts extra. */
export function readyFor(move, ready) {
  let sum = 0, all = 0, worst = 1;
  for (const [m, part] of Object.entries(move.muscles)) { sum += part * ready[m]; all += part; if (part >= 0.7) worst = Math.min(worst, ready[m]); }
  return all ? 0.6 * (sum / all) + 0.4 * worst : 1;
}
/** Hours until a muscle is back at `goal`. */
export const hoursTo = (value, goal = 0.85) => (value >= goal ? 0 : Math.ceil(24 * Math.log2(Math.log(value) / Math.log(goal))));
