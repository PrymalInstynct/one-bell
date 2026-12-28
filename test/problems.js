import { BELL, duration, mirror, pose, solve } from '../src/figure/solve.js';

const parts = j => ({ head: j.head.p.y - 0.1, kneeR: j.legR.b.y - 0.035, kneeL: j.legL.b.y - 0.035, ankleR: j.legR.c.y - 0.02, ankleL: j.legL.c.y - 0.02, elbowR: j.armR.b.y - 0.02, elbowL: j.armL.b.y - 0.02, handR: j.handR.grip.y, handL: j.handL.grip.y, hips: j.pelvis.p.y - 0.08 });

/** Everything wrong with one position. */
export const problems = j => {
  const out = [];
  if (j.miss > 0.02) out.push(`a limb is ${(j.miss * 100).toFixed(1)} cm short`);
  for (const [name, y] of Object.entries(parts(j))) if (y < -0.02) out.push(`${name} ${(-y * 100).toFixed(1)} cm under the floor`);
  if (j.bell) {
    const ball = j.bell.p.clone().addScaledVector(j.bell.down, BELL.arm);
    if (ball.y - BELL.r < -0.015) out.push(`bell ${((BELL.r - ball.y) * 100).toFixed(1)} cm under the floor`);
    if (ball.distanceTo(j.head.p) < BELL.r + 0.075) out.push(`bell in the head (${(ball.distanceTo(j.head.p) * 100).toFixed(0)} cm)`);
  }
  return out;
};

/** Everything wrong with a movement: its frames, the mirrored frames, and 60 moments in between. */
export const faults = m => {
  const bad = [];
  m.frames.forEach((f, i) => { for (const [name, p] of [['frame', f.pose], ['mirrored frame', mirror(f.pose)]]) problems(solve(p)).forEach(x => bad.push(`${name} ${i + 1}: ${x}`)); });
  const total = duration(m.frames);
  for (let i = 0; i < 60; i++) problems(pose(m.frames, total * i / 60)).forEach(x => bad.push(`at ${(total * i / 60).toFixed(2)} s: ${x}`));
  return bad;
};
