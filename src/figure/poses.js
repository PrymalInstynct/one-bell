// Positions that many movements share. The working side is the right; the app mirrors for the left.
import { BODY, FLOOR, REACH, solve } from './solve.js';

/** A copy of `base` with changes. Feet, hands and bell are merged one level deep, `null` removes something. */
export const change = (base, more = {}) => {
  const out = { ...base, ...more };
  if (more.feet) out.feet = { R: { ...base.feet.R, ...more.feet.R }, L: { ...base.feet.L, ...more.feet.L } };
  if (more.hands) out.hands = { ...base.hands, ...more.hands };
  return out;
};
const feet = (width, turn = 12, x = 0) => ({ R: { x, z: width, yaw: -turn }, L: { x, z: -width, yaw: turn } });
export const both = h => ({ R: h, L: h.at ? { ...h, at: [h.at[0], h.at[1], -h.at[2]] } : h });
/** Slides the feet along the floor (`way` -1 back, 1 forward) until the legs are straight. */
export const straight = (p, sides = ['R', 'L'], way = -1) => {
  const out = change(p);
  for (const side of sides) {
    const test = x => { const q = change(out, { feet: { [side]: { x } } }), leg = solve(q)[`leg${side}`]; return leg.a.distanceTo(leg.c); };
    let [near, far] = [out.hips[0], out.hips[0] + way * 1.1];
    for (let i = 0; i < 24; i++) { const x = (near + far) / 2; if (test(x) < BODY.thigh + BODY.shin - 0.0025) near = x; else far = x; }
    out.feet = { ...out.feet, [side]: { ...out.feet[side], x: near } };
  }
  return out;
};
/** Moves the hips forward until the legs are straight, for planks at any height. */
export const plank = p => {
  const test = x => { const leg = solve({ ...p, hips: [x, p.hips[1], p.hips[2]] }).legR; return leg.a.distanceTo(leg.c); };
  let near = p.feet.R.x + 0.1, far = near + 1;
  for (let i = 0; i < 24; i++) { const x = (near + far) / 2; if (test(x) < BODY.thigh + BODY.shin - 0.0025) near = x; else far = x; }
  return { ...p, hips: [near, p.hips[1], p.hips[2]] };
};
/** The same pose further forward or back. */
export const shift = (p, dx) => {
  const at = o => (o?.at ? { ...o, at: [o.at[0] + dx, o.at[1], o.at[2]] } : o);
  return {
    ...p, hips: [p.hips[0] + dx, p.hips[1], p.hips[2]],
    feet: { R: { ...p.feet.R, x: p.feet.R.x + dx }, L: { ...p.feet.L, x: p.feet.L.x + dx } },
    ...(p.hands && { hands: Object.fromEntries(Object.entries(p.hands).map(([k, h]) => [k, at(h)])) }),
    ...(p.bell && { bell: { ...p.bell, ...(p.bell.grip && { grip: at(p.bell.grip) }) } }),
  };
};
/** Hip height for legs that are almost straight. */
export const TALL = 0.905;

export const SIDE = { el: 4, ab: 9, ext: 0.97 };          // arm at the side
export const FREE = { el: 28, ab: 32, ext: 0.95 };        // free arm, for balance
export const ONHIP = { hip: [0.03, 0.1, 0.17], elbow: [-0.45, 0, 1] };
export const RACKHAND = { chest: [0.075, 0.03, 0.05], elbow: [0.12, -1, 0.3] };
export const RACK = { hold: 'R', dir: 'rack', turn: 55 };
export const OVER = { hold: 'R', dir: 'over', turn: 40 };
export const LOCKOUT = { el: 178, ab: 5, ext: 0.985, elbow: [0.3, 0, 1] };

export const STAND = { hips: [0, TALL, 0], feet: feet(0.13), hands: both(SIDE) };
export const WIDE = { hips: [0, 0.899, 0], feet: feet(0.2, 16), hands: both(SIDE) };
/** Hips far back, shins upright, flat back: the bottom of a deadlift. */
export const HINGE = { hips: [-0.25, 0.73, 0], tilt: 66, head: -24, feet: feet(0.2, 14) };
/** Low enough to take the bell from the floor, `x` = 0.06 in front of the ankles. */
export const PICK = { hips: [-0.27, 0.655, 0], tilt: 68, head: -26, feet: feet(0.2, 14) };
export const SQUAT = { hips: [-0.16, 0.41, 0], tilt: 27, bend: -3, head: -12, feet: feet(0.21, 24) };
export const PLANK = straight({
  hips: [-0.43, 0.415, 0], tilt: 71, head: -4,
  feet: { R: { x: -1.31, z: 0.1, heel: 72, knee: [0.2, -1, 0] }, L: { x: -1.31, z: -0.1, heel: 72, knee: [0.2, -1, 0] } },
  hands: { R: { at: [0.03, 0.03, 0.2], flat: true, elbow: [-0.4, -1, 0.5] }, L: { at: [0.03, 0.03, -0.2], flat: true, elbow: [-0.4, -1, 0.5] } },
});
/** On the back, knees bent, feet flat. The head points away from +x. */
export const SUPINE = { hips: [0, 0.1, 0], tilt: -90, head: 4, feet: feet(0.13, 4, 0.42), hands: both({ at: [-0.05, 0.03, 0.34], flat: true, elbow: [0.1, 0, 1] }) };
export const LYING = { ...SUPINE, feet: { R: { x: 0.8, y: 0.01, z: 0.12, point: -70, yaw: -8 }, L: { x: 0.8, y: 0.01, z: -0.12, point: -70, yaw: 8 } } };
export const TALLKNEEL = {
  hips: [0, 0.5, 0], hands: both(SIDE),
  feet: { R: { x: -0.4, y: -0.02, z: 0.12, point: 165, knee: [1, -0.4, 0] }, L: { x: -0.4, y: -0.02, z: -0.12, point: 165, knee: [1, -0.4, 0] } },
};
/** Right knee down, left foot in front. */
export const HALFKNEEL = {
  hips: [0, 0.485, 0], hands: both(SIDE),
  feet: { R: { x: -0.48, z: 0.1, heel: 78, knee: [1, -0.9, 0] }, L: { x: 0.42, z: -0.11, yaw: 4 } },
};
export const ALLFOURS = {
  hips: [-0.5, 0.5, 0], tilt: 84, head: -6,
  feet: { R: { x: -0.95, y: -0.02, z: 0.11, point: 165, knee: [1, -1, 0] }, L: { x: -0.95, y: -0.02, z: -0.11, point: 165, knee: [1, -1, 0] } },
  hands: { R: { at: [0.02, 0.03, 0.18], flat: true, elbow: [-0.3, -1, 0.4] }, L: { at: [0.02, 0.03, -0.18], flat: true, elbow: [-0.3, -1, 0.4] } },
};
export const SIT = { hips: [0, 0.11, 0], tilt: -4, feet: { R: { x: 0.78, z: 0.13, y: 0.01, point: -72, yaw: -10 }, L: { x: 0.78, z: -0.13, y: 0.01, point: -72, yaw: 10 } }, hands: both({ at: [-0.12, 0.05, 0.22], flat: true }) };

/** The bell at the chest, held by the horns. */
export const GOBLET = { hold: 'both', style: 'horns', grip: { chest: [0.15, 0.03, 0] }, elbow: [0.1, -1, 0.18] };
/** The bell on the floor, `x` in front of the ankles. */
export const onFloor = (x = 0, z = 0, turn = 0) => ({ hold: 'none', grip: { at: [x, FLOOR, z] }, turn });
export const gripFloor = (x = 0, z = 0, turn = 0) => ({ hold: 'both', grip: { at: [x, FLOOR, z] }, turn, elbow: [-0.7, -0.2, 0.4] });
export const hang = (el = 0, ext = 0.97) => ({ hold: 'both', grip: { el, ext }, dir: 'hang', elbow: [-0.6, -0.2, 0.4] });
export { FLOOR, REACH };
