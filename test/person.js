// A made-up person in front of the camera: moves like the figure, but with their own size, tempo and range, seen by a camera that is never quite right.
import { MOVES } from '../src/data/moves.js';
import { PARTS, fromFigure } from '../src/eye/body.js';
import { flip } from '../src/eye/count.js';
import { PICK, STAND } from '../src/figure/poses.js';
import { duration, pose, solve } from '../src/figure/solve.js';

/** Random numbers that are the same every time. */
export const dice = seed => { let a = seed * 2654435761 >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const each = (b, f) => ({ R: Object.fromEntries(PARTS.map(p => [p, f(b.R[p], `R${p}`)])), L: Object.fromEntries(PARTS.map(p => [p, f(b.L[p], `L${p}`)])), nose: f(b.nose, 'nose') });
const mix = (a, b, t) => each(a, (p, k) => { const q = k === 'nose' ? b.nose : b[k[0]][k.slice(1)]; return [0, 1, 2].map(i => p[i] + (q[i] - p[i]) * t).concat(1); });

/**
 * Looks at `reps` rounds of a movement: a list of [body, seconds]. `view` turns the camera (90: side-on), `noise` is the error in metres,
 * `range` below 1 makes every repetition smaller, `half` does it from the start only (half a squat), a larger `tempo` is faster, `around` adds picking the bell up and putting it down,
 * `spoil` makes a mistake (see wrong.js).
 */
export function film(move, { side = 'R', reps = 5, fps = 15, tempo = 1, size = 1, noise = 0.02, view = 60, range = 1, half = 1, around = true, seed = 1, change = p => p, spoil = null } = {}) {
  const m = MOVES[move], own = side === 'L' ? flip(m.frames) : m.frames, frames = own.map(f => ({ ...f, pose: change(f.pose) })), roll = dice(seed), T = duration(frames), drift = {}; let list = [];
  const still = p => fromFigure(solve(p)), first = fromFigure(pose(frames, 0)), rest = still(STAND), grab = still(PICK), reach = range * half, centre = reach === 1 ? null : half < 1 ? first : mix(first, fromFigure(pose(frames, T / 2)), 0.5);
  const go = (from, to, secs) => { for (let t = 0; t < secs; t += 1 / fps) list.push(mix(from, to, t / secs)); };
  if (around === true || around === 'before') { go(rest, rest, 1); go(rest, grab, 1); go(grab, first, 1); go(first, first, 0.7); }
  for (let k = 0; k < reps; k++) { const own = tempo * (0.9 + 0.2 * roll()); for (let t = 0; t < T; t += own / fps) { const b = fromFigure(pose(frames, t)); list.push(centre ? mix(centre, b, reach) : b); } }
  if (spoil) list = spoil(list, fps);
  if (around === true || around === 'after') { go(first, first, 1.5); go(first, grab, 1); go(grab, rest, 1); }
  const turn = (90 - view) * Math.PI / 180 * (side === 'L' ? -1 : 1), [c, s] = [Math.cos(turn), Math.sin(turn)], far = view < 25 ? null : side === 'L' ? 'R' : 'L';
  // The camera looks from the working side. Errors come and go slowly, and are twice as big in depth. As in the recordings, shoulders and hips
  // are always seen, the far leg well enough from half a turn but not from the side, and the far arm badly.
  const hidden = part => (/shoulder|hip|ear/.test(part) ? null : /elbow|wrist/.test(part) ? 0.3 : view <= 50 ? 0.75 : view <= 70 ? 0.55 : 0.35);
  return list.map((b, i) => [each(b, (p, k) => {
    const e = (drift[k] ??= [0, 0, 0]); for (let j = 0; j < 3; j++) e[j] = 0.7 * e[j] + (roll() + roll() + roll() - 1.5) * 1.43 * noise;
    const [x, y, z] = p, away = side === 'L' ? -1 : 1, base = k[0] === far ? hidden(k) : null, seen = base === null ? 0.9 : (drift[`${k} seen`] = Math.max(0.1, Math.min(0.9, base + 0.9 * ((drift[`${k} seen`] ?? base) - base) + (roll() - 0.5) * 0.12)));
    return [(x * c - z * s) * size * away + e[0], y * size + e[1], (x * s + z * c) * size * away + e[2] * 2, seen];
  }), i / fps]);
}
