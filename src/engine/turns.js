// What has to happen between two sets before the next one can start: getting down, getting up, or changing sides.
import { MOVES } from '../data/moves.js';

/** Seconds these changes take at least, however short the planned rest is. */
export const NEED = { side: 12, floor: 20, stand: 20 };
/** Seconds between the parts of a workout: warm-up, exercises, stretches. */
export const SECTION = 30;
/** What changes from one set to the next: 'floor' (get down), 'stand' (get up), 'side', or null. In a set with a `window` the clock decides when the next one starts. */
export function shift(from, to) {
  if (from?.do !== 'work' || to?.do !== 'work' || from.window) return null;
  if (MOVES[from.move].floor !== MOVES[to.move].floor) return MOVES[to.move].floor ? 'floor' : 'stand';
  return from.move === to.move && from.side !== to.side ? 'side' : null;
}
/** Seconds that these changes add to a list of steps, on top of the rests in it. */
export function shifting(steps) {
  let last = null, rest = 0, sum = 0;
  for (const s of steps) {
    if (s.do === 'rest') { rest += s.seconds; continue; }
    sum += Math.max(0, (NEED[shift(last, s)] ?? 0) - rest); last = s; rest = 0;
  }
  return sum;
}
