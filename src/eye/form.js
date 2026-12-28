// What the camera can judge about form. Each check looks at one repetition, or at two seconds of a hold.
//
// A check gets `low` and `high`, the typical measures at the two ends, `most`, what was reached near the top, and `all`, the typical measures over the
// whole time (see body.js). `sunk` and `stand` say where the legs were at the bottom and at the top: 0 is the low end of the figure, 1 its high end.
// `top` is how far the whole body came toward the high end, on the same scale. `fall` is how many seconds the way down takes at the speed of its middle part, `tilt` how the figure itself holds its shoulders. A check returns true for a fault, false when all is well, null when it can't tell
// and undefined when there is nothing to judge.
// `from` are the angles it can judge from: 0 faces the camera (or away from it), 90 is side-on. The limits are wide on purpose: the camera is off
// by 10 to 15 degrees, and a coach who is wrong is worse than one who says nothing. What right and wrong look like is in docs/camera.md.
const HINGES = ['deadlift', 'suitcase-deadlift', 'kickstand-deadlift', 'swing', 'one-hand-swing', 'hand-to-hand-swing', 'clean', 'high-pull', 'snatch'];
const SQUATS = ['goblet-squat', 'rack-squat', 'thruster'], LUNGES = ['reverse-lunge', 'split-squat', 'cossack-squat'];
const OVERHEAD = ['press', 'push-press', 'half-kneeling-press', 'bottoms-up-press', 'thruster', 'snatch', 'triceps-extension'];
const has = (...x) => x.every(v => v !== null && v !== undefined), own = (part, name, c) => part(name + (c.side ?? 'R')) ?? (c.side ? null : part(`${name}L`)), above = (x, limit) => (has(x) ? x > limit : x), below = (x, limit) => (has(x) ? x < limit : x);
/** The larger of both sides, of those that can be seen. */
const larger = (part, name) => { const v = [part(`${name}R`), part(`${name}L`)].filter(x => x !== null); return v.length ? Math.max(...v) : null; };
const SIDE = [25, 90], FRONT = [0, 62];

/** `say` is for the voice, `text` for lists, `word` for across the room, `way` where to go (an arrow), `mark` the part of the body to point at.
 * `late`: someone who has not got there yet may still do it, so the coach waits before it says so. */
export const CHECKS = {
  depth: { for: [...SQUATS, ...LUNGES], say: 'Sit a little deeper', text: 'Go deeper', word: 'Deeper', way: 'down', mark: ['hip', 'knee'], test: c => above(c.sunk, LUNGES.includes(c.move) ? 0.16 : 0.21) },
  hinge: { for: HINGES, from: SIDE, say: 'Hips back, less knee bend', text: 'Hips back instead of down', word: 'Hips back', mark: ['hip', 'knee'], test: c => { const k = larger(c.low, 'knee'), t = c.low('tip'); return has(k, t) ? k < 100 && t < 35 : null; } },
  tall: { for: [...HINGES, ...SQUATS, 'single-leg-deadlift'], say: 'Stand all the way up', text: 'Stand up fully at the top', word: 'Stand tall', way: 'up', mark: ['shoulder', 'hip', 'knee'], late: true, test: c => below(c.stand, 0.8) },
  back: { for: [...HINGES, ...OVERHEAD, 'curl', 'rack-carry', 'goblet-march'], from: SIDE, say: 'Finish tall, don’t lean back', text: 'Leaning back at the top', word: 'Don’t lean back', mark: ['shoulder', 'hip'], test: c => below(c.high('tip'), -21) },
  lock: { for: [...OVERHEAD, 'floor-press'], say: 'Lock the arm out', text: 'Straighten the arm at the top', word: 'Lock it out', way: 'up', mark: ['shoulder', 'elbow', 'wrist'], late: true, test: c => below(own(c.most, 'elbow', c), 135) },
  arm: { for: ['get-up', 'half-get-up', 'windmill', 'overhead-carry'], say: 'Keep the arm locked', text: 'Keep the arm with the bell straight', word: 'Arm straight', way: 'up', mark: ['shoulder', 'elbow', 'wrist'], test: c => below(own(c.all, 'elbow', c), 132) },
  chest: { for: ['row', 'two-hand-row'], say: 'Keep your chest still', text: 'Chest rises with the pull', word: 'Chest still', mark: ['shoulder', 'hip'], test: c => { const a = c.low('lean'), b = c.high('lean'); return has(a, b) ? a - b > 26 : null; } },
  fold: { for: ['row', 'two-hand-row'], from: SIDE, say: 'Fold further at the hips', text: 'Fold further before you pull', word: 'Fold further', way: 'down', mark: ['shoulder', 'hip'], test: c => below(c.low('lean'), 28) },
  tip: { for: ['single-leg-deadlift'], from: SIDE, say: 'Tip further forward', text: 'Tip further forward at the bottom', word: 'Tip further', way: 'down', mark: ['shoulder', 'hip'], test: c => below(c.low('lean'), 45) },
  // The bell is in the hand of the lifted leg, so that leg is on the side of the coach.
  leg: { for: ['single-leg-deadlift'], from: SIDE, say: 'Reach the back leg long', text: 'Keep the back leg long', word: 'Leg long', mark: ['knee', 'ankle'], test: c => below(own(c.low, 'knee', c), 130) },
  bridge: { for: ['glute-bridge'], say: 'Hips higher', text: 'Lift your hips all the way', word: 'Hips higher', way: 'up', mark: ['hip'], late: true, test: c => below(c.stand, 0.8) },
  feet: { for: ['glute-bridge'], from: SIDE, say: 'Feet closer to your hips', text: 'Feet too far from your hips', word: 'Feet closer', mark: ['knee', 'ankle'], test: c => above(larger(c.high, 'knee'), 118) },
  long: { for: ['pullover'], say: 'Keep your arms long', text: 'Elbows bend on the way back', word: 'Arms long', mark: ['shoulder', 'elbow', 'wrist'], test: c => below(larger(c.low, 'elbow'), 108) },
  floor: { for: ['pullover'], from: SIDE, say: 'Keep your hips on the floor', text: 'Hips lift as you reach back', word: 'Hips down', way: 'down', mark: ['hip'], test: c => above(c.low('sag'), 0.09) },
  over: { for: ['pullover'], from: SIDE, say: 'Bring the bell back over your chest', text: 'Bring the bell all the way over your chest', word: 'Over your chest', mark: ['shoulder', 'wrist'], late: true, test: c => below(c.top, 0.75) },
  line: { for: ['bell-push-up', 'plank-drag'], from: SIDE, say: 'Hips in line with your shoulders', text: 'Hips in one line with shoulders and feet', word: 'Hips in line', mark: ['shoulder', 'hip', 'ankle'], test: c => { const s = c.all('sag'); return has(s) ? s < -0.07 || s > 0.13 : null; } },
  knees: { for: ['goblet-squat', 'rack-squat'], from: FRONT, say: 'Push your knees out', text: 'Knees fall inward', word: 'Knees out', way: 'out', mark: ['hip', 'knee', 'ankle'], test: c => below(c.low('knees'), 0.76) },
  level: { for: ['suitcase-deadlift', 'suitcase-carry', 'rack-carry', 'overhead-carry', 'goblet-march'], from: FRONT, say: 'Shoulders level', text: 'Keep both shoulders level', word: 'Shoulders level', mark: ['shoulder'], test: c => { const l = c.high('level'); return has(l) ? Math.abs(l - c.tilt) > 14 : null; } },
  slow: { for: ['goblet-squat', 'rack-squat', ...LUNGES, 'press', 'half-kneeling-press', 'bottoms-up-press', 'floor-press', 'bell-push-up', 'triceps-extension', 'pullover'], say: 'Slower on the way down', text: 'Lower it more slowly', word: 'Slower down', way: 'down', mark: ['hip', 'wrist'], test: c => below(c.fall, 0.4) },
};
/** How far someone is turned away from the camera, whether they face it or not: 0 to 90. */
export const aside = turned => 90 - Math.abs(turned - 90);
/** Can this check be judged from there? */
export const seenFrom = (id, turned) => { const { from } = CHECKS[id], a = aside(turned); return !from || (a >= from[0] && a <= from[1]); };
const list = Object.entries(CHECKS);
export const checksFor = move => list.filter(([, c]) => c.for.includes(move)).map(([id]) => id);
