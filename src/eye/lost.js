// Notices someone who works hard at something else: steady movement back and forth that never becomes a repetition.
// Nothing here knows what the other movement is. It only counts how often the body goes back and forth, and starts again with every repetition.
import { NOISE } from './body.js';

/** What to follow. Both legs together, because walking moves them in turn and that is no exercise. */
const LINES = [['kneeR', 'kneeL'], ['hipUpR', 'hipUpL'], ['lean'], ['handUpR'], ['handUpL'], ['elbowR'], ['elbowL']];
const SWING = 2.6; // how far there and back, in units of NOISE: about 35 degrees at the knee, or a hand that moves 25 cm
const ROUNDS = 4; // back and forth this often: picking up the bell, a sip of water or finding the right spot takes fewer
const SECONDS = 6; // and for at least this long
const STILL = 3.5; // seconds without a turn: whatever it was, it is over

/** Counts the turns of one line of numbers that go at least SWING apart. */
const zigzag = () => { let low = null, high = null, way = 0; return x => { low = Math.min(low ?? x, x); high = Math.max(high ?? x, x); if (way >= 0 && x < high - SWING) { way = -1; low = x; return true; } if (way <= 0 && x > low + SWING) { way = 1; high = x; return true; } return false; }; };
/** `see(m, time)` takes the measures of a body and tells whether it is time to speak up, `reset` starts again. `pace` is the time for one repetition, `turns` how often the movement itself goes back and forth in one. */
export function lost({ pace, turns }) {
  let all; const reset = () => { all = LINES.map(() => ({ turn: zigzag(), times: [] })); }; reset();
  const still = Math.max(STILL, pace * 1.2), need = 2 * ROUNDS * Math.max(1, turns), long = Math.max(SECONDS, 2.5 * pace);
  return { reset, see(m, time) {
    let is = false;
    LINES.forEach((names, i) => {
      const line = all[i]; if (names.some(n => m[n][1] < 0.5)) return;
      if (line.times.length && time - line.times.at(-1) > still) line.times = [];
      if (line.turn(names.reduce((s, n) => s + m[n][0] / NOISE[n], 0) / names.length)) line.times.push(time);
      if (line.times.length >= need && time - line.times[0] >= long) is = true;
    });
    return is;
  } };
}
/** How often a movement goes back and forth in one repetition, from its figure: `bodies` are the measures over some repetitions. */
export function turnsOf(bodies, reps) { return Math.max(...LINES.map(names => { const turn = zigzag(); return bodies.filter(m => turn(names.reduce((s, n) => s + m[n][0] / NOISE[n], 0) / names.length)).length; })) / 2 / reps; }
