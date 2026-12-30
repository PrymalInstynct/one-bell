// Counts repetitions. Every exercise already has a figure that moves, so its two most different positions are known:
// a person who moves from one to the other and back has done a repetition. No exercise needs its own rules.
import { duration, mirror, pose } from '../figure/solve.js';
import { NOISE, fromFigure, measures } from './body.js';

export const flip = frames => frames.map(f => ({ ...f, pose: mirror(f.pose) }));
/** What the camera would measure on the figure, `n` times over one round of its movement. */
export const track = (frames, n = 60) => Array.from({ length: n }, (_, i) => { const j = pose(frames, duration(frames) * i / n); return { m: measures(fromFigure(j)), hand: hands(j), at: i / n }; });
const hands = j => (j.bell?.p ? j.bell.p.y : (j.handR.grip.y + j.handL.grip.y) / 2) + j.chest.p.y + j.pelvis.p.y;

/** The two ends of a movement: { from, way: { name: change }, power }. `from` is the low end, where the weight is down. `at`: where they are, when that is known (0 to 1, both). */
export function ends(frames, at = null) {
  const all = at ? at.map(x => track(frames)[Math.round(x * 60)]) : track(frames), names = Object.keys(NOISE);
  let best = null;
  for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) {
    const far = names.reduce((sum, n) => sum + ((all[i].m[n][0] - all[k].m[n][0]) / NOISE[n]) ** 2, 0);
    if (!best || far > best.far) best = { far, a: all[i], b: all[k] };
  }
  const [low, high] = best.a.hand < best.b.hand ? [best.a, best.b] : [best.b, best.a];
  return { from: Object.fromEntries(names.map(n => [n, low.m[n][0]])), way: Object.fromEntries(names.map(n => [n, high.m[n][0] - low.m[n][0]])), power: Math.sqrt(best.far) };
}
const LEGS = /^(knee|hip|thigh|hipUp)[RL]$/;
/** The same two ends, for the legs alone. */
export const legsOf = end => ({ ...end, way: Object.fromEntries(Object.entries(end.way).filter(([n]) => LEGS.test(n))) });
/** Where a body is between the two ends: 0 low, 1 high. `off` says how unlike the movement it looks, `seen` how much of it is in view. */
export function place(end, m) {
  let along = 0, all = 0, full = 0; const parts = [];
  for (const n in end.way) {
    const [value, seen] = m[n], w = Math.max(0, Math.min(1, (seen - 0.3) / 0.4)), way = end.way[n] / NOISE[n], x = (value - end.from[n]) / NOISE[n];
    along += w * x * way; all += w * way * way; full += way * way; parts.push([w, x, way]);
  }
  if (all < 0.15 * full) return { at: null, off: null, seen: all / full };
  const at = along / all, clip = Math.max(-0.2, Math.min(1.2, at)); let off = 0, sum = 0;
  for (const [w, x, way] of parts) { off += w * Math.min(9, (x - clip * way) ** 2); sum += w; }
  return { at, off: Math.sqrt(off / sum), seen: all / full };
}

const middle = list => list.sort((a, b) => a - b)[list.length >> 1];
const FAR = 2.15; // more unlike the movement than this is something else: a drink of water, a walk around the room
const START = 1.75; // the same for the low end, where movements that start high or take a detour begin with picking up the bell
/** The figure itself may take a detour between its two ends (from the shoulder, not straight from the floor); the person may too. */
export const farthest = (end, all) => { const own = all.map(x => place(end, x.m).off).sort((a, b) => a - b); return FAR + Math.max(0, own[Math.floor(own.length * 0.8)] - 1.2); };
/**
 * Follows one end-to-end movement. `see(at, off, time)` returns what just happened: { rep: { from, to, since, time } } for a
 * repetition, { left: true } when the body goes back from the end where it was counted, { short: at, end } for a turn before the end 'low' or 'high' was reached (the one that was missed by more), or null.
 * `far`: how unlike the movement a repetition may look. `fresh`: a set of this movement starts where a repetition ends, so getting there for the first time is not one yet.
 */
export function follow({ pace = 1.5, doneAt = 'high', fresh = false, far = FAR } = {}) {
  const s = { up: null, low: null, high: null, lowAt: 0, highAt: 0, top: null, peak: null, dip: null, last: -Infinity, range: 1, turned: null, offs: [], fresh };
  const flat = v => (doneAt === 'high' ? v : 1 - v); // a repetition that ends low is the same thing upside down
  return function see(place, off, time) {
    if (place === null) return null; // moving about beyond an end is no repetition, so that part is cut off
    const at = Math.max(-0.15, Math.min(1.15, flat(place))), need = Math.max(0.33, 0.55 * s.range); s.offs.push([at, off, time]);
    if (s.up === null) { s.up = at > 0.6; if (s.up) s.fresh = false; s.low = s.high = at; s.lowAt = s.highAt = time; return null; }
    if (s.up) {
      if (at > s.high) { s.high = at; s.highAt = time; }
      if (at < s.high - need) { s.up = false; s.turned = s.highAt; s.low = at; s.lowAt = time; s.offs = [[at, off, time]]; s.dip = s.top = s.peak = null; return { left: true }; }
      if (at < s.high - 0.28) s.dip = Math.min(s.dip ?? 1, at);
      else if (s.dip !== null && at > s.high - 0.1) { const short = s.dip; s.dip = null; s.high = at; if (short < 0.7) return { short: flat(short), end: doneAt === 'high' ? 'low' : 'high' }; }
      return null;
    }
    s.peak = Math.max(s.peak ?? at, at);
    if (s.peak > s.low + 0.28 && at < s.peak - 0.2) { const top = s.peak, shallow = s.low > 1 - top; s.peak = at; return shallow ? { short: flat(s.low), end: doneAt === 'high' ? 'low' : 'high' } : { short: flat(top), end: doneAt }; }
    if (at < s.low) { s.low = at; s.lowAt = time; s.top = null; s.peak = at; }
    if (at < s.low + 0.12) s.offs = s.offs.filter(o => o[2] > time - 0.6); // only the way up is judged, not lying down or waiting before it
    if (at < s.low + need) return null;
    // On the way up and past the middle: it counts near the end of the movement, or where this person stops.
    s.top = Math.max(s.top ?? at, at);
    if (at < Math.min(0.85, s.low + 0.85 * s.range) && at > s.top - 0.06) return null;
    if (at < 0.45 || time - s.last < 0.4 * pace) return null;
    const first = s.fresh, likeness = [middle(s.offs.map(o => o[1])), middle(s.offs.filter(o => o[0] < s.low + 0.12).map(o => o[1]))], strange = likeness[0] > far || ((fresh || far > FAR + 0.2) && likeness[1] > START);
    const rep = { from: flat(s.low), to: flat(at), since: s.turned === null ? s.lowAt - pace : Math.max(s.turned, s.lowAt - 2 * pace), time };
    s.up = true; s.fresh = false; s.high = at; s.highAt = time; s.dip = s.top = s.peak = null;
    if (strange || first) return null;
    s.range += 0.3 * (Math.min(1.1, at - s.low) - s.range); s.last = time;
    return { rep };
  };
}
