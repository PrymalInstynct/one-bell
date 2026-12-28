// Turns a pose description into joint positions. No drawing here, so tests can check every pose.
//
// World: x is where the figure faces, y is up, z is the figure's right. Metres and degrees.
// A pose:
//   hips  [x, y, z]        middle between the hip joints
//   tilt                   the trunk leans forward (90 = face down, -90 = on the back)
//   yaw, roll              turn (to the left) and side lean (to the right) of the hips
//   bend, side, twist      the same three for the spine, on top of the hips
//   head                   nod, relative to the chest
//   feet  { R, L }         { x, z, yaw, heel }  on the ground, `heel` lifts the heel over the ball of the foot
//                          { x, y, z, yaw, point }  in the air, `point` turns the toes down
//                          `knee: [x, y, z]` says where the knee points when that is not obvious
//   hands { R, L }         { el, ab, ext }  arm direction: el 0 hangs, 90 forward, 180 overhead; ab outward; ext 0..1 of its length
//                          { at: [x, y, z] }  a place in the world
//                          { chest: [f, u, o] } or { hip: [f, u, o] }  forward, up and outward from the breastbone or the hips
//                          { knee: [x, y, z] }  from the knee on the same side
//                          `high` (0 to 180) says how far the shoulder rises with the arm, for someone who isn't upright
//                          `elbow: [f, u, o]` says where the elbow points, `flat` opens the hand
//                          `flat` with `at` puts the palm down: the place is the heel of the hand, the wrist bends.
//                          `fingers: [x, y, outward]` says where the fingers of such a hand point (forward by default)
//   Between two poses: `step` on a foot lifts it that many metres on the way, `swing` moves it in an arc around the
//   hip, `hop` on the pose lifts the whole body.
//   bell  { hold: 'R' | 'L' | 'both' | 'none', grip, dir, turn, style }
//                          `grip` places the handle for 'both' and 'none', like a hand; `dir` points from the handle to the ball
import { Matrix4, Quaternion, Vector3 } from 'three';

const RAD = Math.PI / 180;
export const BODY = {
  hip: 0.095, lumbar: 0.1, waist: 0.15, chest: 0.25, neck: 0.295, head: 0.152, shoulder: 0.185,
  upper: 0.29, fore: 0.255, hand: 0.075, thigh: 0.42, shin: 0.41, ankle: 0.08, ball: 0.13,
};
export const BELL = { r: 0.1, arm: 0.155 };
export const REACH = BODY.upper + BODY.fore + BODY.hand;
/** Height of the handle when the bell stands on the floor. */
export const FLOOR = BELL.r + BELL.arm;

const DIRS = {
  hang: [0, -1, 0],
  rack: [0.25, -0.75, 0.62],
  over: [-0.72, -0.62, 0.3],
  up: [0, 1, 0],
  arm: [0, -1, 0], // in line with the arm, set in bellFrame
};
const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const mix = (a, b, t) => a + (b - a) * t;
const mixList = (a, b, t) => a.map((n, i) => mix(n, b[i], t));
const turnY = q => new Quaternion().setFromAxisAngle(v(0, 1, 0), q * RAD);
const basis = (x, y) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, v().crossVectors(x, y)));

/** Hips or spine: turn, then lean, then side lean. */
const attitude = (yaw, tilt, roll) => turnY(yaw)
  .multiply(new Quaternion().setFromAxisAngle(v(0, 0, 1), -tilt * RAD))
  .multiply(new Quaternion().setFromAxisAngle(v(1, 0, 0), roll * RAD));

/** Two bones from `a` to `target`; the middle joint goes toward `pole`. */
export function reach(a, target, l1, l2, pole) {
  const line = target.clone().sub(a);
  const far = line.length();
  const d = Math.min(Math.max(far, Math.abs(l1 - l2) + 0.02), l1 + l2 - 1e-4);
  const dir = far > 1e-6 ? line.divideScalar(far) : v(0, -1, 0);
  const out = pole.clone().addScaledVector(dir, -pole.dot(dir));
  if (out.lengthSq() < 1e-8) out.set(dir.y, -dir.x, 0.01);
  out.normalize();
  const along = (l1 * l1 + d * d - l2 * l2) / (2 * d);
  const mid = a.clone().addScaledVector(dir, along).addScaledVector(out, Math.sqrt(Math.max(0, l1 * l1 - along * along)));
  return { mid, end: a.clone().addScaledVector(dir, d), out, miss: Math.abs(far - d) };
}

const foot = f => ({ x: 0, y: 0, z: 0, yaw: 0, heel: 0, point: 0, ...f });
/** Height on the way between two poses: 0 at both ends. */
const rise = (a, b, t) => 4 * t * (1 - t) * Math.max(a ?? 0, b ?? 0);
const mixFoot = (a, b, t) => {
  const [p, q] = [foot(a), foot(b)];
  const r = Object.fromEntries(['x', 'y', 'z', 'yaw', 'heel', 'point'].map(k => [k, mix(p[k], q[k], t)]));
  const knee = f => f.knee ?? [Math.cos(f.yaw * RAD), 0.8, -Math.sin(f.yaw * RAD)];
  return { ...r, y: r.y + rise(a.step, b.step, t), knee: mixList(knee(p), knee(q), t) };
};

/** Where a hand (or a handle held with both) goes, given the trunk. */
function place(spec, body, side) {
  const s = side === 'L' ? -1 : 1;
  const own = side ? body.shoulder[side] : body.shoulder.R.clone().add(body.shoulder.L).multiplyScalar(0.5);
  const local = (f, u, o, q) => v(f, u, o * s).applyQuaternion(q);
  let target;
  if (spec.at) target = v(...spec.at);
  else if (spec.chest) target = body.breast.clone().add(local(...spec.chest, body.chest.q));
  else if (spec.hip) target = body.pelvis.p.clone().add(local(...spec.hip, body.pelvis.q));
  else if (spec.knee) target = body.knee[side].clone().add(v(...spec.knee));
  else {
    const { el = 0, ab = 0, ext = 1 } = spec, cos = Math.cos(ab * RAD);
    target = v(Math.sin(el * RAD) * cos, -Math.cos(el * RAD) * cos, Math.sin(ab * RAD) * s)
      .applyQuaternion(body.heading).multiplyScalar(ext * REACH).add(own);
  }
  const elbow = local(...(spec.elbow ?? [-0.6, -0.35, 0.5]), body.chest.q);
  return { target, elbow };
}

const palm = s => (s.fingers || (s.flat && s.at) ? 1 : 0);
/** From direction to direction along an arc, the length changes evenly. Opposite directions go past the front. */
function arc(a, b, t, front) {
  const [la, lb] = [a.length(), b.length()], [p, q] = [a.clone().normalize(), b.clone().normalize()];
  if (p.dot(q) < -0.97) { const via = front.clone().addScaledVector(p, -front.dot(p)).normalize(); return (t < 0.5 ? arc(p, via, t * 2, front) : arc(via, q, t * 2 - 1, front)).multiplyScalar(mix(la, lb, t)); }
  return p.applyQuaternion(new Quaternion().slerp(new Quaternion().setFromUnitVectors(p, q), t)).multiplyScalar(mix(la, lb, t));
}
const angled = s => !s.at && !s.chest && !s.hip && !s.knee;
function placeBetween(a, b, t, body, side) {
  if (!b || t === 0) return place(a, body, side);
  if (angled(a) && angled(b)) {
    const get = (s, k, or) => s[k] ?? or;
    const elbow = mixList(a.elbow ?? [-0.6, -0.35, 0.5], b.elbow ?? [-0.6, -0.35, 0.5], t);
    const from = get(a, 'el', 0), way = get(b, 'el', 0) - from, el = from + (Math.abs(way) > 200 ? way - 360 * Math.sign(way) : way) * t; // the short way round
    return place({ el, ab: mix(get(a, 'ab', 0), get(b, 'ab', 0), t), ext: mix(get(a, 'ext', 1), get(b, 'ext', 1), t), elbow }, body, side);
  }
  const p = place(a, body, side), q = place(b, body, side);
  const elbow = p.elbow.lerp(q.elbow, t);
  if (!side || (a.at && b.at)) { const target = p.target.lerp(q.target, t); target.y += rise(a.step, b.step, t); return { target, elbow }; }
  // A free hand travels around the shoulder, not straight through the body.
  const own = body.shoulder[side], target = arc(p.target.sub(own), q.target.sub(own), t, v(1, 0, side === 'L' ? -0.6 : 0.6).applyQuaternion(body.heading)).add(own);
  target.y = Math.max(target.y, 0.03);
  return { target, elbow };
}

const STYLES = { handle: [0.042, 0], horns: [0.075, 0.055], ball: [0.105, 0.15] };
const direction = (bell, body) => {
  const [f, u, o] = Array.isArray(bell.dir) ? bell.dir : DIRS[bell.dir ?? 'hang'];
  return v(f, u, o * (bell.hold === 'L' ? -1 : 1)).applyQuaternion(bell.dir === 'rack' || bell.body ? body.chest.q : body.heading).normalize();
};
/** Position of the handle and the way the bell points. `arms` is empty until the arms are known. */
function bellFrame(bell, body, arms) {
  const held = bell.hold === 'R' || bell.hold === 'L';
  const p = held ? arms[bell.hold].grip.clone() : place(bell.grip, body, null).target;
  let down = direction(bell, body);
  if (held && bell.dir === 'arm') down = arms[bell.hold].grip.clone().sub(arms[bell.hold].elbow).normalize();
  if (!held && bell.dir === 'arm') down = p.clone().sub(place({ el: 0, ext: 0 }, body, null).target).normalize();
  const across = v(0, 0, 1).applyQuaternion(body.heading).applyQuaternion(turnY(bell.turn ?? 0));
  across.addScaledVector(down, -across.dot(down)).normalize();
  const up = down.clone().negate();
  return { p, q: basis(v().crossVectors(up, across), up), down, across };
}
const mixFrame = (a, b, t) => {
  const q = a.q.clone().slerp(b.q, t);
  return { p: a.p.clone().lerp(b.p, t), q, down: v(0, -1, 0).applyQuaternion(q), across: v(0, 0, 1).applyQuaternion(q) };
};

/** The ankle above a foot; a raised heel turns it over the ball of the foot. */
const ankleOf = f => {
  const h = f.heel * RAD, lift = -BODY.ball * Math.cos(h) + BODY.ankle * Math.sin(h) + BODY.ball;
  return v(f.x, f.y + BODY.ball * Math.sin(h) + BODY.ankle * Math.cos(h), f.z).addScaledVector(v(1, 0, 0).applyQuaternion(turnY(f.yaw)), lift);
};

/** Joints for the pose `t` of the way from `a` to `b`. */
export function solve(a, b = null, t = 0) {
  if (!b) { b = a; t = 0; }
  const n = key => mix(a[key] ?? 0, b[key] ?? 0, t);
  const body = { shoulder: {}, knee: {} };
  let miss = 0;

  // Trunk
  const pelvis = { p: v(...mixList(a.hips, b.hips, t)), q: attitude(n('yaw'), n('tilt'), n('roll')) }, hop = rise(a.hop, b.hop, t);
  pelvis.p.y += hop;
  const curl = part => new Quaternion().slerp(attitude(n('twist'), n('bend'), n('side')), part);
  const step = (from, q, y) => from.clone().add(v(0, y, 0).applyQuaternion(q));
  const lumbar = step(pelvis.p, pelvis.q, BODY.lumbar);
  const belly = { p: lumbar, q: pelvis.q.clone().multiply(curl(0.5)) };
  const chest = { p: step(lumbar, belly.q, BODY.waist), q: pelvis.q.clone().multiply(curl(1)) };
  const neck = step(chest.p, chest.q, BODY.neck);
  const headQ = chest.q.clone().multiply(attitude(n('look'), n('head'), 0));
  const head = { p: step(neck, headQ, BODY.head), q: headQ };
  Object.assign(body, { pelvis, chest, breast: step(chest.p, chest.q, BODY.chest - 0.06).add(v(0.1, 0, 0).applyQuaternion(chest.q)), heading: turnY(n('yaw') + n('twist') * 0.5) });

  // Legs
  const out = { pelvis, belly, chest, neck: { p: neck, q: headQ }, head };
  for (const side of ['R', 'L']) {
    const s = side === 'L' ? -1 : 1, f = mixFoot(a.feet[side], b.feet[side], t);
    const facing = turnY(f.yaw), hip = pelvis.p.clone().add(v(0, 0, BODY.hip * s).applyQuaternion(pelvis.q));
    f.y += hop;
    let ankle = ankleOf(f);
    if (t > 0 && t < 1 && (a.feet[side].swing || b.feet[side].swing)) {
      const [from, to] = [a, b].map(p => ankleOf(foot(p.feet[side])).sub(v(...p.hips).add(v(0, 0, BODY.hip * s).applyQuaternion(attitude(p.yaw ?? 0, p.tilt ?? 0, p.roll ?? 0)))));
      ankle = arc(from, to, t, v(1, 0, 0)).add(hip);
      ankle.y = Math.max(ankle.y, BODY.ankle);
    }
    const leg = reach(hip, ankle, BODY.thigh, BODY.shin, v(...f.knee));
    miss = Math.max(miss, leg.miss);
    body.knee[side] = leg.mid;
    const pitch = new Quaternion().setFromAxisAngle(v(0, 0, 1), -(f.heel + f.point) * RAD);
    out[`leg${side}`] = { a: hip, b: leg.mid, c: leg.end, front: leg.out };
    out[`foot${side}`] = { p: leg.end, q: facing.clone().multiply(pitch), toe: f.heel };
  }

  // Shoulders rise and move forward with the arm.
  const lifted = side => {
    const e = s => s?.high ?? (s && angled(s) ? raised(s) : 0), one = p => e(p.hands?.[side] ?? (p.bell?.hold === 'both' ? p.bell.grip : null));
    return Math.max(0, Math.min(1, (mix(one(a), one(b), t) - 70) / 100));
  };
  for (const side of ['R', 'L']) {
    const s = side === 'L' ? -1 : 1, up = lifted(side);
    body.shoulder[side] = step(chest.p, chest.q, BODY.chest).add(v(0, 0.045 * up, (BODY.shoulder - 0.025 * up) * s).applyQuaternion(chest.q));
  }

  // Bell first when both hands are on it (or nobody holds it), otherwise after the arm that holds it.
  const free = p => p.bell && (p.bell.hold === 'both' || p.bell.hold === 'none');
  const early = p => (free(p) ? bellFrame(p.bell, body, {}) : null);
  let bell = null;
  if (free(a) && free(b) && angled(a.bell.grip) && angled(b.bell.grip)) {
    const { target } = placeBetween(a.bell.grip, b.bell.grip, t, body, null);
    bell = { ...mixFrame(early(a), early(b), t), p: target };
  } else if (free(a) && free(b)) bell = mixFrame(early(a), early(b), t);

  const spot = (frame, p, side) => {
    const [gap, low] = STYLES[p.bell.style ?? 'handle'];
    return frame.p.clone().addScaledVector(frame.across, gap * (side === 'L' ? -1 : 1)).addScaledVector(frame.down, low);
  };
  // On the way between two positions a bell in both hands stays within reach.
  if (bell && t > 0 && t < 1 && a.bell.hold === 'both' && b.bell.hold === 'both') {
    for (let i = 0; i < 3; i++) for (const side of ['R', 'L']) {
      const line = body.shoulder[side].clone().sub(spot(bell, a, side)), over = line.length() - REACH + 0.005;
      if (over > 0) bell.p.addScaledVector(line.normalize(), over);
    }
  }
  const hand = (p, side) => {
    if (p.hands?.[side]) return p.hands[side];
    if (p.bell?.hold !== 'both') return { el: 4, ab: 9, ext: 0.97 }; // nothing to do: at the side
    return { at: spot(bell ?? early(p), p, side).toArray(), elbow: p.bell.elbow ?? [-0.15, -0.8, 0.45] };
  };
  const arms = {};
  for (const side of ['R', 'L']) {
    const { target, elbow } = placeBetween(hand(a, side), hand(b, side), t, body, side);
    const [ha, hb] = [hand(a, side), hand(b, side)], bent = mix(palm(ha), palm(hb), t);
    const arm = reach(body.shoulder[side], target, BODY.upper, BODY.fore + BODY.hand * (1 - bent), elbow);
    // A free hand may cut the corner between two positions, a planted one may not.
    if (t === 0 || t === 1 || bell?.p || (a.hands?.[side]?.at && b.hands?.[side]?.at)) miss = Math.max(miss, arm.miss);
    const fore = arm.end.clone().sub(arm.mid).normalize();
    const wrist = arm.mid.clone().addScaledVector(fore, BODY.fore);
    const open = mix(ha.flat ? 1 : 0, hb.flat ? 1 : 0, t), palmar = arm.out.clone().negate(), along = fore.clone();
    if (bent > 0) { // the hand leaves the line of the forearm
      const fingers = h => v(...(h.fingers ?? [1, 0, 0.15])).multiply(v(1, 1, side === 'L' ? -1 : 1)).normalize();
      along.copy(arc(fore, palm(ha) && palm(hb) ? arc(fingers(ha), fingers(hb), t, fore) : fingers(palm(ha) ? ha : hb), bent, v(1, 0, 0)));
      palmar.lerp(v(0, 1, 0), bent);
    }
    const grip = bent > 0 ? wrist.clone().addScaledVector(along, BODY.hand) : arm.end;
    arms[side] = { grip, elbow: arm.mid };
    out[`arm${side}`] = { a: body.shoulder[side], b: arm.mid, c: wrist, front: arm.out.clone().negate() };
    out[`hand${side}`] = { p: wrist, q: basis(orth(palmar, along), along), open, grip };
  }
  if (a.bell && b.bell && !bell && (a.bell.hold === 'none' || b.bell.hold === 'none')) bell = mixFrame(early(a) ?? early(b), early(b) ?? early(a), t); // still on the floor
  if (a.bell && b.bell && !bell) bell = mixFrame(bellFrame(a.bell, body, arms), bellFrame(b.bell, body, arms), t);
  out.bell = bell;
  out.miss = miss;
  return out;
}

/** How far an arm is lifted, forward or sideways: 0 hangs, 180 is overhead. */
const raised = ({ el = 0, ab = 0 }) => Math.acos(Math.max(-1, Math.min(1, Math.cos(el * RAD) * Math.cos(ab * RAD)))) / RAD;
function orth(x, y) {
  x.addScaledVector(y, -x.dot(y));
  return x.lengthSq() < 1e-8 ? v(y.y, -y.x, 0).normalize() : x.normalize();
}

/** The same pose with left and right exchanged. */
export function mirror(p) {
  const flip = (o, keys) => o && Object.fromEntries(Object.entries(o).map(([k, x]) => [k, keys.includes(k) && x !== undefined ? (Array.isArray(x) ? [x[0], x[1], -x[2]] : -x) : x]));
  const foot = f => flip(f, ['z', 'yaw', 'knee']), hand = h => flip(h, ['at', 'knee']);
  const m = { ...flip(p, ['hips', 'yaw', 'roll', 'side', 'twist', 'look']), feet: { R: foot(p.feet.L), L: foot(p.feet.R) } };
  if (p.hands) {
    m.hands = {};
    if (p.hands.L) m.hands.R = hand(p.hands.L);
    if (p.hands.R) m.hands.L = hand(p.hands.R);
  }
  if (p.bell) m.bell = { ...p.bell, hold: { R: 'L', L: 'R' }[p.bell.hold] ?? p.bell.hold, turn: -(p.bell.turn ?? 0), ...(p.bell.grip && { grip: flipGrip(p.bell.grip) }) };
  if (Array.isArray(p.bell?.dir) && (p.bell.hold === 'both' || p.bell.hold === 'none')) m.bell.dir = [p.bell.dir[0], p.bell.dir[1], -p.bell.dir[2]];
  return m;
}
const flipGrip = g => Object.fromEntries(Object.entries(g).map(([k, x]) => [k, ['at', 'chest', 'hip'].includes(k) ? [x[0], x[1], -x[2]] : k === 'ab' ? -x : x]));

const EASE = {
  inout: t => t * t * (3 - 2 * t), out: t => 1 - (1 - t) ** 2.2, in: t => t ** 2.2, lin: t => t,
};
/** Joints of a looping movement at `time` seconds. Frames: { pose, d (seconds to get there), hold, ease }. */
export function pose(frames, time) {
  const total = duration(frames);
  let t = ((time % total) + total) % total;
  for (let i = 0; i < frames.length; i++) {
    const to = frames[(i + 1) % frames.length], hold = frames[i].hold ?? 0;
    if (t < hold) return solve(frames[i].pose);
    t -= hold;
    if (t < to.d) return solve(frames[i].pose, to.pose, EASE[to.ease ?? 'inout'](t / to.d));
    t -= to.d;
  }
  return solve(frames[0].pose);
}
export const duration = frames => frames.reduce((sum, f) => sum + f.d + (f.hold ?? 0), 0);
