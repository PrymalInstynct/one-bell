// Mistakes on purpose, one for each check in eye/form.js. They bend the made-up person of person.js before the camera sees it; bones keep their length.
import { Vector3 } from 'three';
import { measures } from '../src/eye/body.js';
import { plan } from '../src/eye/coach.js';
import { place } from '../src/eye/count.js';
import { BODY, reach } from '../src/figure/solve.js';

const RAD = Math.PI / 180, v = p => new Vector3(p[0], p[1], p[2]), list = p => [p.x, p.y, p.z, 1], mid = (a, b) => v(a).add(v(b)).multiplyScalar(0.5);
const FRONT = new Vector3(1, 0, 0), RIGHT = new Vector3(0, 0, 1), HEAD = ['ear', 'shoulder'], ARM = ['elbow', 'wrist'];
const smooth = x => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const copy = b => ({ R: { ...b.R }, L: { ...b.L }, nose: b.nose });
const spin = (p, at, axis, deg) => list(v(p).sub(at).applyAxisAngle(axis, deg * RAD).add(at));
/** Turns the trunk around the hips, above 0 backwards. The arms go along, or with `hang` keep their direction. */
const lean = (b, deg, hang = false) => {
  const out = copy(b), at = mid(b.R.hip, b.L.hip); out.nose = spin(b.nose, at, RIGHT, deg);
  for (const s of ['R', 'L']) { for (const p of HEAD) out[s][p] = spin(b[s][p], at, RIGHT, deg); const way = v(out[s].shoulder).sub(v(b[s].shoulder)); for (const p of ARM) out[s][p] = hang ? list(v(b[s][p]).add(way)) : spin(b[s][p], at, RIGHT, deg); }
  return out;
};
/** Bends an elbow to `deg`: the hand comes closer to the shoulder. */
const bent = (b, s, deg) => {
  const out = copy(b), a = v(b[s].shoulder), way = v(b[s].wrist).sub(a), far = Math.sqrt(BODY.upper ** 2 + BODY.fore ** 2 - 2 * BODY.upper * BODY.fore * Math.cos(deg * RAD)); if (way.length() <= far) return out;
  const arm = reach(a, a.clone().add(way.setLength(far)), BODY.upper, BODY.fore, new Vector3(0.6, -0.2, s === 'R' ? 1 : -1)); out[s].elbow = list(arm.mid); out[s].wrist = list(arm.end); return out;
};
/** Moves the hips and keeps the feet where they are. */
const sit = (b, dx, dy) => {
  const out = copy(b), way = new Vector3(dx, dy, 0); out.nose = list(v(b.nose).add(way));
  for (const s of ['R', 'L']) { for (const p of ['hip', ...HEAD, ...ARM]) out[s][p] = list(v(b[s][p]).add(way)); const leg = reach(v(out[s].hip), v(b[s].ankle), BODY.thigh, BODY.shin, new Vector3(1, 0.2, s === 'R' ? 0.35 : -0.35)); out[s].knee = list(leg.mid); }
  return out;
};
const level = (b, deg) => { const out = copy(b), at = mid(b.R.shoulder, b.L.shoulder); for (const s of ['R', 'L']) for (const p of [...HEAD, ...ARM]) out[s][p] = spin(b[s][p], at, FRONT, deg); return out; };
const trunk = b => { const w = mid(b.R.shoulder, b.L.shoulder).sub(mid(b.R.hip, b.L.hip)); return Math.atan2(w.x, w.y) / RAD; };

/** What a mistake does to one body. `up` is 0 at the low end of the movement and 1 at the high end, `s` the working side, `much` the size: 1 is clear for everyone to see. */
const BEND = {
  hinge: (b, up, s, much) => { const w = 1 - smooth(up / 0.7), hip = mid(b.R.hip, b.L.hip), heel = mid(b.R.ankle, b.L.ankle); return lean(sit(b, w * much * (heel.x - 0.2 - hip.x), w * much * (heel.y + 0.4 - hip.y)), w * much * Math.max(0, trunk(b) - 22), true); },
  back: (b, up, s, much) => lean(b, 32 * much * smooth((up - 0.5) / 0.4)),
  lock: (b, up, s, much) => bent(b, s, 180 - 72 * much * smooth((up - 0.4) / 0.4)),
  arm: (b, up, s, much) => bent(b, s, 180 - 72 * much),
  chest: (b, up, s, much) => lean(b, 38 * much * smooth((up - 0.2) / 0.6)),
  fold: (b, up, s, much) => lean(b, Math.max(0, trunk(b) - (30 - 14 * much)), true),
  tip: (b, up, s, much) => lean(b, Math.max(0, trunk(b) - (60 - 30 * much)), true),
  leg: (b, up, s, much) => { const out = copy(b), w = 1 - smooth(up / 0.8); for (const p of ['ankle', 'heel', 'toe']) out[s][p] = spin(b[s][p], v(b[s].knee), RIGHT, -75 * much * w); return out; },
  feet: (b, up, s, much) => { const out = copy(b); for (const k of ['R', 'L']) { for (const p of ['ankle', 'heel', 'toe']) out[k][p] = list(v(b[k][p]).add(new Vector3(0.28 * much, 0, 0))); out[k].knee = list(reach(v(b[k].hip), v(out[k].ankle), BODY.thigh, BODY.shin, new Vector3(0, 1, 0)).mid); } return out; },
  long: (b, up, s, much) => ['R', 'L'].reduce((out, k) => bent(out, k, 180 - 95 * much), b),
  floor: (b, up, s, much) => { const out = copy(b), way = new Vector3(0, 0.16 * much * (1 - smooth(up / 0.7)), 0); for (const k of ['R', 'L']) { out[k].hip = list(v(b[k].hip).add(way)); out[k].knee = list(reach(v(out[k].hip), v(b[k].ankle), BODY.thigh, BODY.shin, new Vector3(0, 1, 0)).mid); } return out; },
  line: (b, up, s, much) => { const out = copy(b); for (const k of ['R', 'L']) { out[k].hip = list(v(b[k].hip).add(new Vector3(0, -0.2 * much, 0))); out[k].knee = list(v(b[k].knee).add(new Vector3(0, -0.1 * much, 0))); } return out; },
  knees: (b, up, s, much) => { const out = copy(b), w = 0.6 * much * (1 - smooth(up / 0.8)), z = (b.R.knee[2] + b.L.knee[2]) / 2; for (const k of ['R', 'L']) out[k].knee = [b[k].knee[0], b[k].knee[1], b[k].knee[2] + (z - b[k].knee[2]) * w, 1]; return out; },
  level: (b, up, s, much) => level(b, (s === 'R' ? 1 : -1) * 24 * much),
};
/** The whole body turns back before the high end, by a part of the way. */
const stop = share => (bodies, ups, much) => { const limit = 1 - share * much, at = bodies[ups.reduce((m, x, i) => (Math.abs(x - limit) < Math.abs(ups[m] - limit) ? i : m), 0)]; return bodies.map((b, i) => (ups[i] > limit ? at : b)); };
/** Mistakes that change the course of the movement: hips that stay too high at the bottom, or a top that is never reached. */
const COURSE = {
  bridge: stop(0.4), over: stop(0.4),
  depth: (bodies, ups, much) => { const all = bodies.map(height), low = Math.min(...all), limit = low + (Math.max(...all) - low) * 0.4 * much; return bodies.map((b, i) => (all[i] < limit ? sit(b, 0, limit - all[i]) : b)); },
  tall: (bodies, ups, much, move) => (STOOP.has(move) ? bodies.map((b, i) => { const w = much * smooth((ups[i] - 0.4) / 0.4); return lean(sit(b, -0.12 * w, -0.09 * w), -32 * w, true); }) : cap(bodies, 0.3 * much)),
};
/** Not standing up shows in the trunk here, more than in the legs. */
const STOOP = new Set(['swing', 'one-hand-swing', 'hand-to-hand-swing', 'clean', 'high-pull', 'snatch', 'single-leg-deadlift']);
const height = b => (b.R.hip[1] + b.L.hip[1]) / 2;
const cap = (bodies, short) => {
  const all = bodies.map(height), low = Math.min(...all), limit = low + (Math.max(...all) - low) * (1 - short), at = bodies[all.reduce((m, h, k) => (Math.abs(h - limit) < Math.abs(all[m] - limit) ? k : m), 0)];
  // Only the legs and the trunk stop, the arms go on: a press after half a squat is still a press.
  return bodies.map((b, i) => { if (all[i] <= limit) return b; const out = copy(at); for (const s of ['R', 'L']) for (const p of ARM) out[s][p] = list(v(b[s][p]).sub(v(b[s].shoulder)).add(v(at[s].shoulder))); return out; });
};
/** Takes the way down in `secs`: bodies in, bodies out, at the same `fps`. */
const drop = (bodies, ups, fps, secs) => {
  const out = []; let at = 0; const falls = i => i > 0 && ups[i] < ups[i - 1] - 0.002; let runs = 0, inside = 0; ups.forEach((_, i) => { if (falls(i)) { inside++; if (!falls(i - 1)) runs++; } });
  const quick = Math.max(1, inside / Math.max(1, runs) / fps / secs); while (at < bodies.length) { const i = Math.floor(at); out.push(bodies[i]); at += falls(i) ? quick : 1; } return out;
};

/** For `film(move, { spoil })`: makes the mistake `id` in every repetition. */
export const wrong = (id, move, side = 'R', much = 1) => (bodies, fps) => {
  const p = plan(move), end = (side === 'L' && p.L) || p.R, ups = bodies.map(b => place(end, measures(b)).at);
  if (id === 'slow') return drop(bodies, ups, fps, 0.36 / much);
  return COURSE[id] ? COURSE[id](bodies, ups, much, move) : bodies.map((b, i) => BEND[id](b, ups[i], side, much));
};
