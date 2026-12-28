// Is a position possible for a healthy body, and does the way between positions look like a person moving?
// The limits are generous ends of the normal range of motion, in degrees.
import { Quaternion, Vector3 } from 'three';
import { duration, mirror, pose, solve } from '../src/figure/solve.js';

const DEG = 180 / Math.PI;
const between = (a, b) => a.angleTo(b) * DEG;
const dir = (from, to) => to.clone().sub(from).normalize();
const local = (d, q) => d.clone().applyQuaternion(q.clone().invert());

/** Joint angles of one position. */
export const angles = j => {
  const out = {}, spine = j.pelvis.q.clone().invert().multiply(j.chest.q), up = new Vector3(0, 1, 0).applyQuaternion(spine);
  out.spineBend = Math.atan2(up.x, up.y) * DEG;
  out.spineSide = Math.abs(Math.atan2(up.z, Math.hypot(up.x, up.y)) * DEG);
  const untilt = new Quaternion().setFromUnitVectors(up, new Vector3(0, 1, 0)).multiply(spine), front = new Vector3(1, 0, 0).applyQuaternion(untilt);
  out.spineTwist = Math.abs(Math.atan2(front.z, front.x) * DEG);
  out.neck = 2 * Math.acos(Math.min(1, Math.abs(j.chest.q.dot(j.head.q)))) * DEG;
  for (const s of ['R', 'L']) {
    const leg = j[`leg${s}`], arm = j[`arm${s}`], thigh = local(dir(leg.a, leg.b), j.pelvis.q), shin = dir(leg.b, leg.c);
    out[`knee${s}`] = between(dir(leg.a, leg.b), shin);
    out[`hip${s}`] = Math.atan2(thigh.x, -thigh.y) * DEG;
    out[`elbow${s}`] = between(dir(arm.a, arm.b), dir(arm.b, arm.c));
    out[`wrist${s}`] = between(dir(arm.b, arm.c), dir(j[`hand${s}`].p, j[`hand${s}`].grip));
    out[`ankle${s}`] = 90 - between(shin.clone().negate(), new Vector3(1, 0, 0).applyQuaternion(j[`foot${s}`].q)); // above 0: toes toward the shin
  }
  return out;
};
const LIMITS = {
  spineBend: [-55, 75], spineSide: [0, 35], spineTwist: [0, 62], neck: [0, 75],
  knee: [0, 160], hip: [-35, 140], elbow: [0, 155], wrist: [0, 100], ankle: [-80, 45],
};
const limit = name => LIMITS[name.replace(/[RL]$/, '')];

/** The distance from a point to the line between two others. */
const near = (p, a, b) => {
  const line = b.clone().sub(a), t = Math.min(1, Math.max(0, p.clone().sub(a).dot(line) / line.lengthSq()));
  return p.distanceTo(a.clone().addScaledVector(line, t));
};
export const strain = j => {
  const out = [];
  for (const [name, x] of Object.entries(angles(j))) { const [low, high] = limit(name); if (x < low - 0.5 || x > high + 0.5) out.push(`${name} at ${x.toFixed(0)}°`); }
  for (const s of ['R', 'L']) {
    const arm = j[`arm${s}`], hand = j[`hand${s}`];
    if (near(j.head.p, arm.b, arm.c) < 0.1 || near(j.head.p, arm.c, hand.grip) < 0.1) out.push(`arm ${s} through the head`);
    for (const p of [arm.b, hand.grip]) if (near(p, j.belly.p, j.chest.p.clone().lerp(j.neck.p, 0.6)) < 0.075) out.push(`arm ${s} through the trunk`);
  }
  return [...new Set(out)];
};

/** Feet and hands that carry weight stay put, or are lifted to a new place. */
const slides = m => {
  const bad = [];
  if (m.onTheSpot) return bad; // walking on the spot moves the floor instead
  m.frames.forEach((f, i) => {
    const a = f.pose, b = m.frames[(i + 1) % m.frames.length].pose;
    for (const s of ['R', 'L']) {
      const [p, q] = [a.feet[s], b.feet[s]], far = Math.hypot((p.x ?? 0) - (q.x ?? 0), (p.z ?? 0) - (q.z ?? 0));
      if (far > 0.05 && !(p.y > 0.005) && !(q.y > 0.005) && !(p.step || q.step || p.swing || q.swing || a.hop || b.hop)) bad.push(`from frame ${i + 1}: foot ${s} slides ${(far * 100).toFixed(0)} cm`);
      const [h, k] = [a.hands?.[s], b.hands?.[s]];
      if (h?.at && k?.at && h.flat && k.flat && h.at[1] < 0.05 && k.at[1] < 0.05) { const way = Math.hypot(h.at[0] - k.at[0], h.at[2] - k.at[2]); if (way > 0.05 && !(h.step || k.step)) bad.push(`from frame ${i + 1}: hand ${s} slides ${(way * 100).toFixed(0)} cm`); }
    }
  });
  return bad;
};

/** Everything a body would not do, on both sides, over the whole movement. */
export const unnatural = m => {
  const bad = new Set(slides(m)), total = duration(m.frames), sides = { right: m.frames, left: m.frames.map(f => ({ ...f, pose: mirror(f.pose) })) };
  for (const [side, frames] of Object.entries(sides)) {
    frames.forEach((f, i) => strain(solve(f.pose)).forEach(x => bad.add(`${side}, frame ${i + 1}: ${x}`)));
    for (let i = 0; i < 60; i++) strain(pose(frames, total * i / 60)).forEach(x => bad.add(`${side}, at ${(total * i / 60).toFixed(2)} s: ${x}`));
  }
  return [...bad];
};
