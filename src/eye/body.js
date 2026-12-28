// One way to describe a body, for a person in front of the camera and for the figure of the app alike.
//
// A body is { R, L, nose }: per side the points `ear, shoulder, elbow, wrist, hip, knee, ankle, heel, toe`, each [x, y, z, seen] in metres,
// y up, `seen` from 0 to 1. The camera sees a person with their middle at 0; where they stand is not known.
export const PARTS = ['ear', 'shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle', 'heel', 'toe'];
const AT = { ear: [8, 7], shoulder: [12, 11], elbow: [14, 13], wrist: [16, 15], hip: [24, 23], knee: [26, 25], ankle: [28, 27], heel: [30, 29], toe: [32, 31] };
const DEG = 180 / Math.PI;

/** From the points of the pose model: `world` in metres with y down, `flat` on the picture with how well each point is seen. */
export function fromCamera(world, flat) {
  const get = i => [world[i][0], -world[i][1], -world[i][2], inside(flat[i]) ? flat[i][3] : 0];
  const side = k => Object.fromEntries(PARTS.map(p => [p, get(AT[p][k])]));
  return { R: side(0), L: side(1), nose: get(0) };
}
/** A point outside the picture is a guess of the model. */
const inside = ([x, y]) => x > -0.02 && x < 1.02 && y > -0.02 && y < 1.02;

/** From the joints of the figure (see figure/solve.js). */
export function fromFigure(j) {
  const p = v => [v.x, v.y, v.z, 1], side = s => {
    const foot = j[`foot${s}`], toe = foot.p.clone().set(0.15, -0.06, 0).applyQuaternion(foot.q).add(foot.p), heel = foot.p.clone().set(-0.05, -0.06, 0).applyQuaternion(foot.q).add(foot.p);
    const ear = j.head.p.clone().set(0, 0, s === 'R' ? 0.075 : -0.075).applyQuaternion(j.head.q).add(j.head.p);
    return { ear: p(ear), shoulder: p(j[`arm${s}`].a), elbow: p(j[`arm${s}`].b), wrist: p(j[`arm${s}`].c), hip: p(j[`leg${s}`].a), knee: p(j[`leg${s}`].b), ankle: p(j[`leg${s}`].c), heel: p(heel), toe: p(toe) };
  };
  return { R: side('R'), L: side('L'), nose: p(j.head.p.clone().set(0.1, 0, 0).applyQuaternion(j.head.q).add(j.head.p)) };
}

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const size = a => Math.hypot(a[0], a[1], a[2]);
export const middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.max(a[3], b[3])];
export const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (size(a) * size(b) || 1)))) * DEG;
/** The angle at `b`: 180 is a straight joint. */
const joint = (a, b, c) => angle(sub(a, b), sub(c, b));
const UP = [0, 1, 0];

/** What can be measured on one side. Angles in degrees, heights as a share of the body (hip to shoulder plus leg, about 1.35 m). */
const SIDE = {
  knee: { of: ['hip', 'knee', 'ankle'], get: b => joint(b.hip, b.knee, b.ankle), noise: 14 },
  hip: { of: ['shoulder', 'hip', 'knee'], get: b => joint(b.shoulder, b.hip, b.knee), noise: 14 },
  elbow: { of: ['shoulder', 'elbow', 'wrist'], get: b => joint(b.shoulder, b.elbow, b.wrist), noise: 18 },
  arm: { of: ['hip', 'shoulder', 'elbow'], get: b => joint(b.hip, b.shoulder, b.elbow), noise: 16 },
  thigh: { of: ['hip', 'knee'], get: b => angle(sub(b.hip, b.knee), UP), noise: 14 },
  shin: { of: ['knee', 'ankle'], get: b => angle(sub(b.knee, b.ankle), UP), noise: 14 },
  handUp: { of: ['wrist', 'shoulder'], get: (b, long) => (b.wrist[1] - b.shoulder[1]) / long, noise: 0.07 },
  handHip: { of: ['wrist', 'hip'], get: (b, long) => (b.wrist[1] - b.hip[1]) / long, noise: 0.07 },
  handOut: { of: ['wrist'], get: (b, long, to) => dot(sub(b.wrist, to.chest), to.right) / long, noise: 0.08 },
  hipUp: { of: ['hip', 'ankle'], get: (b, long) => (b.hip[1] - b.ankle[1]) / long, noise: 0.06 },
};
const BOTH = {
  lean: { of: ['shoulder', 'hip'], get: b => angle(sub(b.shoulder, b.hip), UP), noise: 12 },
  chestUp: { of: ['shoulder', 'ankle'], get: (b, long) => (b.shoulder[1] - b.ankle[1]) / long, noise: 0.07 },
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const n = size(a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
const flat = a => unit([a[0], 0, a[2]]);
/** The way to this person's right, level with the floor, and the way they face. */
export const facing = b => { const right = flat(sub(middle(b.R.hip, b.R.shoulder), middle(b.L.hip, b.L.shoulder))); return { right, front: cross(UP, right) }; };
/** How far the person is turned away from the camera: 0 faces it, 90 is side-on, 180 shows the back. */
export const turned = b => angle(facing(b).front, [0, 0, 1]);
/** More about a body, for judging form but not for counting. Same shape as `measures`. */
export function details(b) {
  const { right, front } = facing(b), seen = (...p) => Math.min(...p.map(x => x[3])), hip = middle(b.R.hip, b.L.hip), shoulder = middle(b.R.shoulder, b.L.shoulder), ankle = middle(b.R.ankle, b.L.ankle), trunk = unit(sub(shoulder, hip));
  const wide = (p, q) => dot(sub(p, q), right), gap = wide(b.R.ankle, b.L.ankle), line = sub(ankle, shoulder), way = dot(sub(hip, shoulder), line) / (dot(line, line) || 1);
  return {
    tip: [Math.atan2(dot(trunk, front), trunk[1]) * DEG, seen(hip, shoulder)], // above 0 forward, below 0 leaning back
    level: [Math.atan2(b.R.shoulder[1] - b.L.shoulder[1], Math.abs(wide(b.R.shoulder, b.L.shoulder)) || 0.01) * DEG, seen(b.R.shoulder, b.L.shoulder)], // above 0 the right shoulder is higher
    knees: [wide(b.R.knee, b.L.knee) / Math.max(0.12, gap), seen(b.R.knee, b.L.knee, b.R.ankle, b.L.ankle)], // 1: knees over the feet
    sag: [(hip[1] - (shoulder[1] + line[1] * way)) / (size(line) || 1), seen(hip, shoulder, ankle)], // hips above (or below 0: under) the line from shoulders to feet
  };
}
export const NOISE = Object.fromEntries([...['R', 'L'].flatMap(s => Object.entries(SIDE).map(([k, m]) => [k + s, m.noise])), ...Object.entries(BOTH).map(([k, m]) => [k, m.noise])]);

/** The size of a body, from the parts that do not change their length. */
const long = b => {
  const one = s => size(sub(s.shoulder, s.hip)) + size(sub(s.hip, s.knee)) + size(sub(s.knee, s.ankle));
  return (one(b.R) + one(b.L)) / 2;
};
/** All measures of a body: { name: [value, seen] }. */
export function measures(b) {
  const out = {}, tall = long(b), to = { right: facing(b).right, chest: middle(b.R.shoulder, b.L.shoulder) };
  for (const s of ['R', 'L']) for (const [k, m] of Object.entries(SIDE)) out[k + s] = [m.get(b[s], tall, to), Math.min(...m.of.map(p => b[s][p][3]))];
  const mid = Object.fromEntries(['shoulder', 'hip', 'ankle'].map(p => [p, middle(b.R[p], b.L[p])]));
  for (const [k, m] of Object.entries(BOTH)) out[k] = [m.get(mid, tall), Math.min(...m.of.map(p => mid[p][3]))];
  return out;
}
