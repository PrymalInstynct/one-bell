import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { MOVES } from '../src/data/moves.js';
import { mirror, solve } from '../src/figure/solve.js';
import { angles, unnatural } from './anatomy.js';
import { faults } from './problems.js';

describe('every movement keeps its limbs, stays above the floor and off the head', () => {
  for (const [id, m] of Object.entries(MOVES)) it(id, () => expect(faults(m)).toEqual([]));
});

describe('every movement is possible for a healthy body', () => {
  for (const [id, m] of Object.entries(MOVES)) it(id, () => expect(unnatural(m)).toEqual([]));
});

it('the back rounds in the cat and hollows in the cow, above hands and knees that stay put', () => {
  const [cat, cow] = MOVES['cat-cow'].frames.map(f => solve(f.pose));
  expect(angles(cat).spineBend).toBeGreaterThan(50); expect(angles(cow).spineBend).toBeLessThan(-30);
  for (const part of ['armR', 'armL', 'legR', 'legL']) expect(cat[part].c.distanceTo(cow[part].c)).toBeLessThan(0.02);
  for (const j of [cat, cow]) for (const s of ['R', 'L']) expect(Math.abs(j[`leg${s}`].a.x - j[`leg${s}`].b.x)).toBeLessThan(0.1);
});

it('the hands of the inchworm walk one at a time, from a fold to a straight plank', () => {
  const frames = MOVES.inchworm.frames, end = frames.findIndex(f => f.title === 'Plank'), at = i => frames[i].pose.hands;
  for (let i = 2; i < end; i++) expect(['R', 'L'].filter(s => at(i)[s].at[0] !== at(i + 1)[s].at[0])).toHaveLength(1);
  const plank = angles(solve(frames[end].pose)); expect(Math.abs(plank.hipR)).toBeLessThan(15); expect(plank.kneeR).toBeLessThan(15);
});

it('the lying twist rolls the hips to the named side, with both shoulders down and the head turned away', () => {
  const m = MOVES['supine-twist'], front = part => new Vector3(1, 0, 0).applyQuaternion(part.q);
  for (const [side, way] of [['R', 1], ['L', -1]]) {
    const j = solve(side === 'R' ? m.frames[1].pose : mirror(m.frames[1].pose));
    expect(front(j.pelvis).z * way, `${side} hips`).toBeGreaterThan(0.7); expect(front(j.chest).y, `${side} chest`).toBeGreaterThan(0.95); expect(front(j.head).z * way, `${side} head`).toBeLessThan(-0.4);
    expect(Math.abs(j.armR.a.y - j.armL.a.y), `${side} shoulders`).toBeLessThan(0.03);
    for (const s of ['R', 'L']) { expect(j[`leg${s}`].b.z * way, `${side} knee ${s}`).toBeGreaterThan(0.3); expect(j[`leg${s}`].b.y, `${side} knee ${s}`).toBeLessThan(0.27); }
  }
});
