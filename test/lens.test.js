import { describe, expect, it } from 'vitest';
import { copy, nearest, pace, sensor, wish } from '../src/eye/lens.js';

const can = (w, h) => ({ width: { max: w }, height: { max: h } });
/** Runs a camera for `secs`. `rate` gives the pictures a second for a short side. Returns every size it was told to use. */
const run = (rate, secs, short = 1080, see = pace(), from = 0) => { const told = []; let shown = 0; for (let t = from; t < from + secs; t += 1 / rate(short)) { const next = see(++shown, t, short); if (next) { told.push(next); short = next; } } return told; };

describe('the picture to ask for', () => {
  it('takes the shape of the sensor, upright or lying', () => {
    expect(sensor(can(1920, 1080))).toBe(16 / 9); expect(sensor(can(4032, 3024))).toBe(4 / 3); expect(sensor(can(3024, 4032))).toBe(4 / 3); expect(nearest(1080, 1920)).toBe(16 / 9);
    expect(sensor(undefined)).toBe(null); expect(sensor({})).toBe(null);
  });
  it('asks for 1080p in both shapes and for 20 pictures a second', () => {
    expect(wish()).toMatchObject({ width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { min: 20 } }); expect(wish(4 / 3)).toMatchObject({ width: { ideal: 1440 }, height: { ideal: 1080 } });
    expect(wish(16 / 9, 720, false).frameRate.min).toBe(undefined);
  });
  it('gives the pose model a small copy of the same shape', () => {
    expect(copy(1920, 1080)).toEqual({ resizeWidth: 853, resizeHeight: 480 }); expect(copy(1080, 1440)).toEqual({ resizeWidth: 480, resizeHeight: 640 }); expect(copy(640, 480)).toEqual({ resizeWidth: 640, resizeHeight: 480 });
  });
});

describe('a camera that is too slow', () => {
  it('leaves a good one alone', () => { expect(run(() => 30, 60)).toEqual([]); expect(run(() => 20, 60)).toEqual([]); });
  it('steps down until it is fast enough', () => { expect(run(s => (s > 720 ? 12 : 30), 60)).toEqual([720]); expect(run(s => ({ 1080: 8, 720: 14, 480: 30 })[s], 60)).toEqual([720, 480]); });
  it('goes back up when it is only dark', () => { expect(run(() => 12, 60)).toEqual([720, 1080]); });
  it('stays at the smallest', () => { expect(run(() => 12, 60, 480)).toEqual([]); });
  it('does not count the time in the background', () => { const see = pace(); expect(run(() => 30, 4, 1080, see)).toEqual([]); expect(run(() => 30, 10, 1080, see, 100)).toEqual([]); });
});
