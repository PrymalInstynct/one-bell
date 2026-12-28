// The exercises with the bell. One-sided work is written for the right side, the app mirrors it.
import {
  FLOOR, FREE, GOBLET, HALFKNEEL, LOCKOUT, OVER, PICK, PLANK, RACK, RACKHAND, SIDE, SQUAT, STAND, SUPINE, TALL, WIDE,
  change, gripFloor, hang, onFloor, plank, shift
} from '../figure/poses.js';
import { mirror } from '../figure/solve.js';

/** A frame: the pose, seconds to get there, and what else there is to say. */
const f = (pose, d = 0.6, more = {}) => ({ pose, d, ...more });
const tall = [0, 2.25, 0.55], low = [0, 0.95, 0.95];

// ---- Hinge ----
const HOLDBOTH = change(WIDE, { hands: undefined, bell: hang(9, 0.93) });
const LIFTBOTH = change(PICK, { bell: gripFloor(0.06) });
const HIKE = { hips: [-0.29, 0.745, 0], tilt: 66, head: -20, feet: WIDE.feet };
const SNAP = { hips: [-0.05, 0.875, 0], tilt: 12, head: -4, feet: WIDE.feet };
const TOP = { hips: [0.015, 0.902, 0], tilt: -2, feet: WIDE.feet };
const arm2 = (el, ext = 0.94) => ({ hold: 'both', grip: { el, ext }, dir: 'arm', elbow: [-0.5, -0.4, 0.5] });
const arm1 = (el, ext = 0.98, more = {}) => ({ el, ab: -8, ext, ...more });
const swing2 = [
  f(change(HIKE, { bell: arm2(-47) }), 0.3, { ease: 'out', title: 'Hike it back', cue: 'Throw the bell high between your thighs. Forearms touch your legs, back stays long.' }),
  f(change(SNAP, { bell: arm2(12) }), 0.26, { ease: 'in' }),
  f(change(TOP, { bell: arm2(86) }), 0.42, { ease: 'out', hold: 0.06, title: 'Snap and float', cue: 'Drive your hips through and stand like a plank. The bell floats, arms do not lift it.' }),
  f(change(SNAP, { hips: [-0.02, 0.888, 0], tilt: 3, bell: arm2(26) }), 0.4, { ease: 'in', title: 'Wait, then hinge', cue: 'Let the bell fall. Fold only when your arms are about to hit your belt.' }),
];
const swing1 = (free = 30) => [
  f(change(HIKE, { twist: 8, hands: { R: arm1(-45), L: { el: -20, ab: 34, ext: 0.95 } }, bell: { hold: 'R', dir: 'arm' } }), 0.3, { ease: 'out', title: 'Hike it back', cue: 'Thumb points back a little. Keep both shoulders level and square.' }),
  f(change(SNAP, { hands: { R: arm1(12), L: { el: 8, ab: 26, ext: 0.95 } }, bell: { hold: 'R', dir: 'arm' } }), 0.26, { ease: 'in' }),
  f(change(TOP, { hands: { R: arm1(86), L: { el: free, ab: 30, ext: 0.92 } }, bell: { hold: 'R', dir: 'arm' } }), 0.42, { ease: 'out', hold: 0.06, title: 'Float', cue: 'Pull the shoulder back into its socket. Do not let the bell turn you.' }),
  f(change(SNAP, { hips: [-0.02, 0.888, 0], tilt: 3, hands: { R: arm1(26), L: { el: 8, ab: 26, ext: 0.95 } }, bell: { hold: 'R', dir: 'arm' } }), 0.4, { ease: 'in' }),
];
const H2H = (() => {
  const [hike, snap, top, fall] = swing1(70);
  const swap = change(TOP, { hands: undefined, bell: { hold: 'both', grip: { el: 88, ext: 0.92 }, dir: 'arm' } });
  const reach = { ...top.pose, hands: { ...top.pose.hands, L: { el: 80, ab: -4, ext: 0.86 } } };
  const other = x => ({ ...x, pose: mirror(x.pose), title: undefined });
  return [
    { ...hike, cue: 'Swing with one hand, both shoulders square.' }, snap, f(reach, 0.36, { ease: 'out' }),
    f(swap, 0.12, { ease: 'lin', title: 'Trade at the top', cue: 'While the bell is weightless, lay the other hand on the handle and let go with the first.' }),
    { ...other(fall), d: 0.4 }, { ...other(hike), title: 'Other side', cue: 'Same hinge, new hand. The rhythm never changes.' }, other(snap), { ...other(f(reach, 0.36, { ease: 'out' })) }, f(swap, 0.12, { ease: 'lin' }), { ...fall, d: 0.4 },
  ];
})();
const RACKED = change(STAND, { hands: { R: RACKHAND, L: SIDE }, bell: RACK });
const LOCKED = change(STAND, { hands: { R: LOCKOUT, L: SIDE }, bell: OVER });
const PULLED = change(TOP, { hands: { R: { chest: [0.24, -0.12, 0.05], elbow: [-0.6, -0.7, 0.35] }, L: FREE }, bell: { hold: 'R', dir: [0.85, -0.5, 0.1], turn: 30 } });

const hinge = {
  deadlift: {
    name: 'Deadlift', tier: 1, reps: [8, 15], strain: 0.45, muscles: { glutes: 1, hamstrings: 0.9, lowerback: 0.6, quads: 0.4, forearms: 0.4, upperback: 0.3 }, avoid: [],
    frames: [
      f(LIFTBOTH, 1.1, { title: 'Hips back, grip', cue: 'Bell between your ankles. Push your hips behind you, shins stay close to upright.', hold: 0.15 }),
      f(HOLDBOTH, 0.9, { title: 'Push the floor away', cue: 'Stand up in one piece. Squeeze your glutes, ribs down, no leaning back.', hold: 0.35 }),
    ],
    say: ['Hips back, not down', 'Long spine', 'Push the floor away'],
    faults: [['Rounding your back', 'Lift your chest until the logo on your shirt can be read from the front, then pull the slack out of your arms.'], ['Squatting it up', 'Reach your hips to the wall behind you. Your knees bend only as much as they must.']],
    why: 'The hinge is the base of every swing, clean and snatch. Own this one first.',
  },
  'suitcase-deadlift': {
    name: 'Suitcase deadlift', tier: 1, sides: 2, reps: [6, 12], strain: 0.5, muscles: { glutes: 0.9, hamstrings: 0.8, obliques: 0.8, lowerback: 0.5, quads: 0.5, forearms: 0.6 },
    frames: [
      f(change(PICK, { hips: [-0.26, 0.64, 0], hands: { R: { at: [0.05, FLOOR, 0.31], elbow: [-0.6, 0, 0.6] }, L: { el: 5, ab: 14, ext: 0.95 } }, bell: { hold: 'R', turn: 90 }, feet: STAND.feet }), 1.1, { title: 'Grip beside your foot', cue: 'Same hinge, bell outside one foot. Shoulders stay level.', hold: 0.15 }),
      f(change(STAND, { hands: { R: { el: 2, ab: 11, ext: 0.97 } }, bell: { hold: 'R', turn: 90 } }), 0.9, { title: 'Stand without leaning', cue: 'Act as if you hold the same weight on both sides.', hold: 0.3 }),
    ],
    say: ['Shoulders level', 'Squeeze the handle'],
    faults: [['Tipping toward the bell', 'Tighten the side away from the bell and make a fist with the free hand.']],
    why: 'One-sided load makes your waist work to keep you straight.',
  },
  'single-leg-deadlift': {
    name: 'Single-leg deadlift', tier: 2, after: ['deadlift'], sides: 2, reps: [5, 8], strain: 0.6, muscles: { hamstrings: 1, glutes: 1, lowerback: 0.4, calves: 0.3, obliques: 0.4, forearms: 0.4 },
    view: { box: [0, 1.75, 0.85], centre: -0.15, angle: 78 },
    frames: [
      f(change(STAND, { hips: [0, TALL, -0.05], feet: { L: { z: -0.07 }, R: { x: -0.08, z: 0.09, heel: 25 } }, hands: { R: { el: 6, ab: 3, ext: 0.97 }, L: SIDE }, bell: { hold: 'R', turn: 30 } }), 1.3, { title: 'Stand on one leg', cue: 'Bell in the hand opposite the standing leg. Grip the floor with your toes.', hold: 0.3 }),
      f(change(STAND, { hips: [-0.23, 0.79, -0.05], tilt: 76, head: -20, feet: { L: { z: -0.07, yaw: 4 }, R: { x: -1.045, y: 0.61, z: 0.09, yaw: 0, point: 90, knee: [0.1, -1, 0], swing: true } }, hands: { R: { el: 0, ab: -4, ext: 0.98 }, L: { el: 2, ab: 16, ext: 0.9 } }, bell: { hold: 'R', turn: 30 } }), 1.4, { title: 'Reach the heel back', cue: 'Tip like a seesaw. Hips stay square to the floor, back leg long.', hold: 0.25 }),
    ],
    say: ['Hips square', 'Long back leg', 'Slow down'],
    faults: [['Hip opening to the side', 'Point the toes of the lifted foot at the floor.'], ['Losing balance', 'Keep the back toes on the floor, or rest your free hand on a wall.']],
    why: 'Finds and fixes left-right differences, and makes a light bell heavy enough.',
  },
  'kickstand-deadlift': {
    name: 'Kickstand deadlift', tier: 1, sides: 2, reps: [8, 12], strain: 0.5, muscles: { hamstrings: 0.9, glutes: 1, lowerback: 0.5, forearms: 0.4, quads: 0.3 },
    frames: [
      f({ ...PICK, hips: [-0.27, 0.665, 0.02], feet: { R: { x: 0, z: 0.1, yaw: -4 }, L: { x: -0.24, z: -0.13, yaw: 6, heel: 42 } }, bell: gripFloor(0.07, 0.03) }, 1.1, { title: 'One leg works', cue: 'Back toes level with the front heel. Keep nearly all your weight on the front foot.', hold: 0.15 }),
      f({ ...WIDE, hands: undefined, hips: [-0.02, 0.89, 0.02], feet: { R: { x: 0, z: 0.1, yaw: -4 }, L: { x: -0.24, z: -0.13, yaw: 6, heel: 42 } }, bell: hang(9, 0.93) }, 0.9, { title: 'Drive the front heel', cue: 'Stand tall and finish with the glute of the front leg.', hold: 0.3 }),
    ],
    say: ['Weight on the front heel', 'Hips straight back'],
    faults: [['Sharing the load', 'Lift the back foot for a moment. If you fall, you were leaning on it.']],
    why: 'Most of the benefit of a single-leg deadlift without the balancing act.',
  },
  swing: {
    name: 'Two-hand swing', tier: 2, after: ['deadlift'], power: true, reps: [10, 20], strain: 0.6, cardio: 1, muscles: { glutes: 1, hamstrings: 0.9, lowerback: 0.6, abs: 0.4, forearms: 0.5, quads: 0.3, upperback: 0.3 }, avoid: ['back'],
    view: { box: [0, 1.75, 0.8], centre: 0.1, angle: 74 }, frames: swing2,
    say: ['Snap your hips', 'Stand like a plank', 'Let it float', 'Breathe out at the top'],
    faults: [['Lifting with your arms', 'Hold the handle like two hooks. If the bell droops at the top, your hips did not do the work.'], ['Squatting the swing', 'Keep the bell above your knees on the way back.'], ['Leaning back at the top', 'Tighten your belly and finish tall, head to heels in one line.']],
    why: 'In the lab, a 16 kg swing drove the glutes to about 80% of their maximum. Twelve minutes of it is hard cardio.', cite: ['mcgill', 'farrar'],
  },
  'one-hand-swing': {
    name: 'One-hand swing', tier: 3, after: ['swing'], sides: 2, power: true, reps: [8, 15], strain: 0.7, cardio: 1, muscles: { glutes: 1, hamstrings: 0.9, lowerback: 0.6, obliques: 0.7, forearms: 0.8, shoulders: 0.3, upperback: 0.4 }, avoid: ['back'],
    view: { box: [0, 1.75, 0.8], centre: 0.1, angle: 62 }, frames: swing1(),
    say: ['Shoulders square', 'Snap', 'Pack the shoulder'],
    faults: [['Twisting with the bell', 'Reach the free hand forward with it, as if both hands were on the handle.']],
    why: 'The same hinge, plus your waist and grip fighting the twist.',
  },
  'hand-to-hand-swing': {
    name: 'Hand-to-hand swing', tier: 3, after: ['one-hand-swing'], power: true, reps: [10, 20], strain: 0.7, cardio: 1, muscles: { glutes: 1, hamstrings: 0.9, lowerback: 0.6, obliques: 0.7, forearms: 0.8, shoulders: 0.3 }, avoid: ['back'],
    view: { box: [0, 1.75, 0.8], centre: 0.1, angle: 62 }, frames: H2H, beats: 2,
    say: ['Switch when it floats', 'Eyes ahead'],
    faults: [['Chasing the bell', 'Make the swing stronger. A bell that floats gives you time to switch.']],
    why: 'Timing and focus on top of the swing. Counts each hand as one.',
  },
  clean: {
    name: 'Clean', tier: 3, after: ['one-hand-swing'], sides: 2, power: true, reps: [5, 8], strain: 0.7, cardio: 0.6, muscles: { glutes: 0.9, hamstrings: 0.8, biceps: 0.5, forearms: 0.6, upperback: 0.5, obliques: 0.5 }, avoid: ['back', 'wrist'],
    view: { box: [0, 1.75, 0.7], centre: 0.02, angle: 52 },
    frames: [
      f(change(HIKE, { hips: [-0.25, 0.77, 0], tilt: 58, hands: { R: arm1(-38), L: { el: -20, ab: 34, ext: 0.95 } }, bell: { hold: 'R', dir: 'arm', turn: 20 } }), 0.32, { ease: 'out', title: 'Hike it back', cue: 'Start like a one-hand swing, only smaller.' }),
      f(change(SNAP, { hands: { R: arm1(8), L: FREE }, bell: { hold: 'R', dir: 'arm', turn: 20 } }), 0.26, { ease: 'in' }),
      f(PULLED, 0.24, { ease: 'lin', title: 'Zip up your jacket', cue: 'Elbow stays by your ribs. Guide the bell straight up, close to your body.' }),
      f(change(TOP, { hands: { R: RACKHAND, L: SIDE }, bell: RACK }), 0.24, { ease: 'out', hold: 0.55, title: 'Catch it softly', cue: 'Slide your hand through the handle. Fist under your chin, wrist straight, elbow down.' }),
      f(PULLED, 0.24, { ease: 'in' }),
      f(change(SNAP, { hands: { R: arm1(14), L: FREE }, bell: { hold: 'R', dir: 'arm', turn: 20 } }), 0.26, { ease: 'lin' }),
    ],
    say: ['Keep it close', 'Soft hand', 'Straight wrist'],
    faults: [['Bell bangs your forearm', 'Loosen your grip as it rises and spear your hand through the handle early.'], ['Curling it up', 'Your hips lift the bell. The arm only steers.']],
    why: 'The quick way to the rack, where presses and squats begin.',
  },
  'high-pull': {
    name: 'High pull', tier: 4, after: ['one-hand-swing'], sides: 2, power: true, reps: [6, 10], strain: 0.75, cardio: 0.9, muscles: { glutes: 0.9, hamstrings: 0.8, upperback: 0.8, shoulders: 0.5, forearms: 0.7, lowerback: 0.5 }, avoid: ['back', 'shoulder'],
    view: { box: [0, 1.75, 0.75], centre: 0.05, angle: 62 },
    frames: [
      { ...swing1()[0], cue: 'A strong one-hand swing.' }, swing1()[1], f(change(TOP, { hands: { R: arm1(80), L: FREE }, bell: { hold: 'R', dir: 'arm' } }), 0.3, { ease: 'lin' }),
      f(change(TOP, { twist: -8, hands: { R: { chest: [0.2, 0.12, 0.13], high: 95, elbow: [-0.7, 0.45, 0.8] }, L: FREE }, bell: { hold: 'R', dir: [1, 0.05, 0] } }), 0.22, { ease: 'out', hold: 0.08, title: 'Pull the elbow back', cue: 'Row the floating bell toward your ear. Forearm and bell stay in one line.' }),
      f(change(TOP, { hands: { R: arm1(76), L: FREE }, bell: { hold: 'R', dir: 'arm' } }), 0.22, { ease: 'in', title: 'Punch it back out', cue: 'Straighten the arm before the bell drops.' }), swing1()[3],
    ],
    say: ['Elbow back', 'Punch it out'],
    faults: [['Bell flops over your wrist', 'Pull straight back, not up, and keep the wrist flat.']],
    why: 'The bridge between the swing and the snatch.',
  },
  snatch: {
    name: 'Snatch', tier: 4, after: ['high-pull', 'press', 'clean'], sides: 2, power: true, overhead: true, reps: [5, 10], strain: 0.85, cardio: 1, muscles: { glutes: 1, hamstrings: 0.9, shoulders: 0.8, upperback: 0.7, forearms: 0.8, lowerback: 0.5, triceps: 0.4, obliques: 0.4 }, avoid: ['back', 'shoulder', 'wrist'],
    view: { box: tall, centre: 0.05, angle: 62 },
    frames: [
      { ...swing1()[0], cue: 'Hike it like a one-hand swing.' }, swing1()[1],
      f(change(TOP, { twist: -8, hands: { R: { chest: [0.22, 0.16, 0.12], high: 110, elbow: [-0.6, 0.6, 0.8] }, L: FREE }, bell: { hold: 'R', dir: [0.95, 0.3, 0] } }), 0.34, { ease: 'lin', title: 'Pull high', cue: 'Elbow leads. The bell travels close, as if along a wall.' }),
      f(change(TOP, { hands: { R: LOCKOUT, L: SIDE }, bell: OVER }), 0.3, { ease: 'out', hold: 0.5, title: 'Punch through', cue: 'Spear your hand to the ceiling before the bell lands. Lock out, biceps by your ear.' }),
      f(change(TOP, { hands: { R: { el: 112, ab: 2, ext: 0.72, elbow: [-0.3, -0.5, 0.8] }, L: FREE }, bell: { hold: 'R', dir: [0.95, 0.15, 0] } }), 0.34, { ease: 'in', title: 'Turn it over', cue: 'Turn your thumb back and let it fall close to you, straight into the next hike.' }), { ...swing1()[3], d: 0.26, ease: 'lin' },
    ],
    say: ['Punch the ceiling', 'Keep it close', 'Lock it out'],
    faults: [['Bell crashes on your wrist', 'Pull it closer and punch sooner.'], ['Pressing the last part', 'Snap harder. The bell should arrive with a straight arm.']],
    why: 'Hinge, pull and lockout in a single move. Coaches call it the tsar of kettlebell lifts.',
  },
};

// ---- Squat ----
const LUNGE = shift(HALFKNEEL, -0.42), SPLIT = { ...LUNGE, hips: [-0.42, 0.775, 0], feet: { ...LUNGE.feet, R: { ...LUNGE.feet.R, heel: 40, knee: undefined } } };
const COSSACK = { R: { x: 0, z: 0.42, yaw: -22 }, L: { x: 0, z: -0.56, yaw: 12 } };
const squat = {
  'goblet-squat': {
    name: 'Goblet squat', tier: 1, reps: [6, 12], strain: 0.55, muscles: { quads: 1, glutes: 0.8, adductors: 0.5, abs: 0.4, upperback: 0.3, biceps: 0.2 }, avoid: ['knee'],
    frames: [
      f(change(WIDE, { hands: undefined, bell: GOBLET }), 1, { title: 'Hold it at your chest', cue: 'Hands on the horns, elbows down. Feet a bit wider than your hips, toes out.', hold: 0.35 }),
      f(change(SQUAT, { bell: GOBLET }), 1.2, { title: 'Sit between your knees', cue: 'Elbows slide inside your knees. Heels stay down, chest stays proud.', hold: 0.35 }),
    ],
    say: ['Chest up', 'Knees follow your toes', 'Heels down'],
    faults: [['Heels lifting', 'Turn your toes out a little more, or stand with your heels on a thin book.'], ['Knees caving in', 'Push them out with your elbows at the bottom.']],
    why: 'Dan John made this one famous because the bell in front teaches the squat by itself.',
  },
  'rack-squat': {
    name: 'Racked front squat', tier: 2, after: ['goblet-squat'], sides: 2, reps: [5, 8], strain: 0.65, muscles: { quads: 1, glutes: 0.8, obliques: 0.6, abs: 0.5, upperback: 0.4, adductors: 0.4 }, avoid: ['knee'], view: { angle: 48 },
    frames: [
      f(change(WIDE, { hands: { R: RACKHAND, L: { el: 48, ab: 14, ext: 0.92 } }, bell: RACK }), 1, { title: 'Rack it', cue: 'Bell rests on your forearm, fist by your collarbone, wrist straight.', hold: 0.3 }),
      f(change(SQUAT, { hands: { R: RACKHAND, L: { el: 82, ab: 8, ext: 0.92 } }, bell: RACK }), 1.2, { title: 'Sit down level', cue: 'The bell wants to tip you. Keep both hips and shoulders even.', hold: 0.3 }),
    ],
    say: ['Stay level', 'Elbow down', 'Brace your belly'],
    faults: [['Leaning away from the bell', 'Reach the free arm forward and breathe into your belt.']],
    why: 'Off-centre weight trains the trunk while the legs squat.',
  },
  'reverse-lunge': {
    name: 'Goblet reverse lunge', tier: 1, sides: 2, reps: [6, 10], strain: 0.6, muscles: { quads: 0.9, glutes: 1, hamstrings: 0.4, adductors: 0.4, abs: 0.3, calves: 0.3 }, avoid: ['knee'], view: { box: [0, 1.75, 0.8], centre: -0.25, angle: 70 },
    frames: [
      f(change(STAND, { hips: [0, TALL, 0], hands: undefined, feet: { R: { z: 0.1, yaw: -4 }, L: { z: -0.11, yaw: 4 } }, bell: GOBLET }), 0.9, { title: 'Stand tall', cue: 'Bell at your chest, feet under your hips.', hold: 0.3 }),
      f(change(LUNGE, { tilt: 8, feet: { R: { step: 0.07 } }, hands: undefined, bell: GOBLET }), 1.1, { title: 'Step back and down', cue: 'Lower the back knee to just above the floor. Front heel carries you.', hold: 0.2 }),
    ],
    say: ['Front heel', 'Soft knee', 'Stand tall'],
    faults: [['Front knee wobbling', 'Take a wider stance, like train tracks rather than a tightrope.']],
    why: 'Stepping back is gentler on the knee than stepping forward.',
  },
  'split-squat': {
    name: 'Suitcase split squat', tier: 1, sides: 2, reps: [6, 10], strain: 0.6, muscles: { quads: 1, glutes: 0.8, adductors: 0.4, hipflexors: 0.3, obliques: 0.4, forearms: 0.4 }, avoid: ['knee'], view: { box: [0, 1.6, 0.8], centre: -0.35, angle: 66 },
    frames: [
      f(change(SPLIT, { hands: { R: { el: 0, ab: 10, ext: 0.97 }, L: FREE }, bell: { hold: 'R', turn: 90 } }), 1, { title: 'Long stance', cue: 'Bell on the side of the back leg. Feet stay where they are.', hold: 0.2 }),
      f(change(LUNGE, { hands: { R: { el: 0, ab: 12, ext: 0.97 }, L: FREE }, bell: { hold: 'R', turn: 90 } }), 1.2, { title: 'Straight down', cue: 'Drop the back knee toward the floor, trunk upright.', hold: 0.2 }),
    ],
    say: ['Straight down', 'Front heel down'],
    faults: [['Bouncing off the back foot', 'Use the back foot for balance only.']],
    why: 'One leg does most of the work, so a modest bell goes a long way.',
  },
  'cossack-squat': {
    name: 'Cossack squat', tier: 3, after: ['goblet-squat'], sides: 2, reps: [4, 8], strain: 0.65, muscles: { adductors: 1, quads: 0.8, glutes: 0.8, hamstrings: 0.3, abs: 0.3 }, avoid: ['knee'], view: { box: [0, 1.6, 0.85], centre: 0, angle: 14 },
    frames: [
      f({ hips: [0, 0.81, -0.07], feet: COSSACK, bell: GOBLET }, 1.1, { title: 'Wide stance', cue: 'Feet about twice as wide as your shoulders.', hold: 0.25 }),
      f({ hips: [-0.15, 0.425, 0.255], tilt: 27, head: -10, feet: { R: COSSACK.R, L: { ...COSSACK.L, point: -18 } }, bell: GOBLET }, 1.4, { title: 'Sit into one hip', cue: 'The other leg stays straight, toes may lift. Working heel stays down.', hold: 0.3 }),
    ],
    say: ['Heel down', 'Other leg long'],
    faults: [['Heel lifts', 'Go only as low as your heel allows. Depth comes with weeks.']],
    why: 'Strength and stretch for the inner thighs, in a direction daily life forgets.',
  },
  thruster: {
    name: 'Thruster', tier: 3, after: ['rack-squat', 'press'], sides: 2, overhead: true, reps: [5, 8], strain: 0.85, cardio: 0.9, muscles: { quads: 1, glutes: 0.8, shoulders: 0.9, triceps: 0.6, abs: 0.4, obliques: 0.4 }, avoid: ['knee', 'shoulder'], view: { box: tall, angle: 50 },
    frames: [
      f(change(WIDE, { hands: { R: RACKHAND, L: SIDE }, bell: RACK }), 0.6, { title: 'Start racked', cue: 'Elbow down, wrist straight.' }),
      f(change(SQUAT, { hands: { R: RACKHAND, L: { el: 70, ab: 10, ext: 0.92 } }, bell: RACK }), 0.8, { title: 'Squat', cue: 'Full depth you control.', hold: 0.08 }),
      f(change(WIDE, { hands: { R: { el: 140, ab: 14, ext: 0.62, elbow: [0.4, -0.7, 0.7] }, L: SIDE }, bell: { hold: 'R', dir: [-0.2, -0.75, 0.65], turn: 50 } }), 0.55, { ease: 'in' }),
      f(change(WIDE, { hands: { R: LOCKOUT, L: SIDE }, bell: OVER }), 0.35, { ease: 'out', hold: 0.25, title: 'Ride it overhead', cue: 'Use the speed from your legs and finish with a locked elbow.' }),
    ],
    say: ['Legs launch it', 'Lock it out'],
    faults: [['Pressing too late', 'Start the press while your legs are still pushing.']],
    why: 'Legs, shoulders and lungs in one go.',
  },
};

// ---- Push ----
const MIDPRESS = { el: 150, ab: 20, ext: 0.66, elbow: [0.3, -0.7, 0.8] };
const MIDBELL = { hold: 'R', dir: [-0.25, -0.75, 0.6], turn: 50 };
const press = (base, d = 1.1) => [
  f(change(base, { hands: { R: RACKHAND }, bell: RACK }), d + 0.1, { title: 'Rack and brace', cue: 'Crush the handle, squeeze your glutes, ribs down.', hold: 0.35 }),
  f(change(base, { hands: { R: MIDPRESS }, bell: MIDBELL }), d * 0.55, { ease: 'in' }),
  f(change(base, { hands: { R: LOCKOUT }, bell: OVER }), d * 0.5, { ease: 'out', title: 'Press to lockout', cue: 'Push yourself away from the bell. Elbow locked, biceps near your ear.', hold: 0.4 }),
  f(change(base, { hands: { R: MIDPRESS }, bell: MIDBELL }), d * 0.6, { ease: 'in', title: 'Pull it down', cue: 'Lower it slowly, as if you do a pull-up.' }),
];
const ONBACK = change(SUPINE, { hands: { L: { at: [-0.34, 0.03, -0.52], flat: true, fingers: [0.4, 0, 1], elbow: [0.1, 0, 1] } } });
const uneven = (hips, tilt, elbow) => plank(change(PLANK, { hips, tilt, head: -6, hands: { R: { at: [0.05, FLOOR + 0.01, 0.23], elbow: [-0.6, -0.7, 0.7] }, L: { at: [0.02, 0.03, -0.25], flat: true, elbow } }, bell: onFloor(0.05, 0.23, 90) }));
const push = {
  press: {
    name: 'Military press', tier: 2, sides: 2, overhead: true, reps: [3, 8], strain: 0.85, muscles: { shoulders: 1, triceps: 0.8, upperback: 0.4, obliques: 0.5, glutes: 0.2, chest: 0.2 }, avoid: ['shoulder'], view: { box: tall, angle: 38 },
    frames: press(STAND), say: ['Squeeze everything', 'Push yourself away', 'Slow on the way down'],
    faults: [['Leaning back', 'Squeeze your glutes as hard as your fist.'], ['Elbow flaring early', 'Keep the forearm upright the whole way.']],
    why: 'The classic test of one-bell strength. Progress comes from more sets, not grinding.',
  },
  'push-press': {
    name: 'Push press', tier: 3, after: ['press'], sides: 2, power: true, overhead: true, reps: [4, 8], strain: 0.75, cardio: 0.5, muscles: { shoulders: 0.9, triceps: 0.7, quads: 0.6, glutes: 0.5, abs: 0.3 }, avoid: ['shoulder'], view: { box: tall, angle: 50 },
    frames: [
      f(RACKED, 0.6, { title: 'Rack it', cue: 'Weight over the middle of your feet.', hold: 0.25 }),
      f(change(RACKED, { hips: [-0.03, 0.83, 0], tilt: 3 }), 0.28, { title: 'Short, quick dip', cue: 'Bend your knees a few centimetres, trunk straight.' }),
      f(change(LOCKED, { hips: [0.01, TALL, 0] }), 0.34, { ease: 'out', title: 'Drive and lock', cue: 'Legs send the bell up, the arm finishes.', hold: 0.4 }),
      f(change(STAND, { hands: { R: MIDPRESS }, bell: MIDBELL }), 0.5, { ease: 'in' }),
    ],
    say: ['Dip', 'Drive', 'Lock it'],
    faults: [['Turning it into a squat', 'Dip only as deep as you would to jump.']],
    why: 'Lets your legs help, so you can move the bell more often or a heavier one at all.',
  },
  'half-kneeling-press': {
    name: 'Half-kneeling press', tier: 2, sides: 2, overhead: true, reps: [4, 8], strain: 0.8, muscles: { shoulders: 1, triceps: 0.7, obliques: 0.6, glutes: 0.4, abs: 0.4 }, avoid: ['shoulder', 'knee'], view: { box: [0, 1.95, 0.6], angle: 42 },
    frames: press(HALFKNEEL).map((x, i) => (i ? x : { ...x, title: 'Kneel tall', cue: 'Down knee on the side of the bell. Squeeze that glute.' })), say: ['Tall spine', 'Squeeze the down-side glute'],
    faults: [['Arching your back', 'Tuck your tailbone before you press.']],
    why: 'Kneeling takes the legs away, so the trunk has to hold you still.',
  },
  'floor-press': {
    name: 'Floor press', tier: 1, sides: 2, floor: true, reps: [6, 12], strain: 0.6, muscles: { chest: 1, triceps: 0.8, shoulders: 0.5, abs: 0.2 }, view: { box: low, centre: -0.15, angle: 62 },
    frames: [
      f(change(ONBACK, { hands: { R: { at: [-0.3, 0.385, 0.37], elbow: [-1, -0.6, 0.7] } }, bell: { hold: 'R', dir: [-0.45, -0.6, 0.65], turn: 40 } }), 1, { title: 'Elbow on the floor', cue: 'Upper arm about 45° from your body, forearm straight up.', hold: 0.25 }),
      f(change(ONBACK, { hands: { R: { at: [-0.49, 0.705, 0.17], elbow: [-0.2, -0.5, 1] } }, bell: { hold: 'R', dir: [-0.6, -0.75, 0.25], turn: 40 } }), 0.9, { title: 'Press', cue: 'Shoulder blade stays pinned. Turn your fist slightly in and lock out.', hold: 0.3 }),
    ],
    say: ['Shoulder blade down', 'Wrist straight'],
    faults: [['Elbow straight out to the side', 'Bring it closer to your ribs.'], ['Getting into position', 'Roll to the side, hug the bell with both hands, roll back. Leave the same way.']],
    why: 'A bench press without a bench. The floor protects your shoulder.',
  },
  'bell-push-up': {
    name: 'Uneven push-up', tier: 2, sides: 2, floor: true, reps: [4, 10], strain: 0.7, muscles: { chest: 1, triceps: 0.8, shoulders: 0.5, abs: 0.5, obliques: 0.3 }, avoid: ['wrist', 'shoulder'], view: { box: low, centre: -0.5, angle: 62 },
    frames: [
      f(uneven([-0.43, 0.415, 0], 71, [-0.4, -1, 0.5]), 1, { title: 'One hand on the handle', cue: 'Other hand on the floor, body straight from head to heels.', hold: 0.25 }),
      f(uneven([-0.45, 0.31, 0], 78, [-0.6, -0.9, 0.7]), 1.2, { title: 'Lower in one piece', cue: 'Elbows point back at an angle. Stop where you can still push.', hold: 0.1 }),
    ],
    say: ['One straight line', 'Belly tight'],
    faults: [['Bell tips', 'Use a flat-bottomed bell and press straight down on it, or do it on the floor.'], ['Hips sag', 'Do it from your knees and stay straight.']],
    why: 'The raised hand makes the other side work harder.',
  },
  'bottoms-up-press': {
    name: 'Bottoms-up press', tier: 4, after: ['press'], sides: 2, overhead: true, reps: [2, 5], strain: 0.9, muscles: { shoulders: 1, forearms: 1, triceps: 0.6, upperback: 0.6, obliques: 0.4 }, avoid: ['shoulder', 'wrist'], view: { box: [0, 2.35, 0.55], angle: 38 },
    frames: [
      f(change(STAND, { hands: { R: { chest: [0.13, 0.06, 0.13], elbow: [0.25, -1, 0.3] }, L: SIDE }, bell: { hold: 'R', dir: 'up', turn: 0 } }), 1.4, { title: 'Balance it', cue: 'Bell upside down, forearm upright, crush the handle.', hold: 0.5 }),
      f(change(STAND, { hands: { R: { ...LOCKOUT, el: 176 }, L: SIDE }, bell: { hold: 'R', dir: 'up' } }), 1.5, { title: 'Press slowly', cue: 'Eyes on the bell. If it wobbles, squeeze harder or step away and let it drop.', hold: 0.4 }),
    ],
    say: ['Crush the handle', 'Slowly'],
    faults: [['Bell falls over', 'Start with a lighter bell. Never save a falling one.']],
    why: 'In EMG tests it lit up the traps, rotator cuff and biceps more than the normal press.', cite: ['isiklar'],
  },
  'triceps-extension': {
    name: 'Overhead triceps extension', tier: 1, overhead: true, reps: [8, 15], strain: 0.5, muscles: { triceps: 1, shoulders: 0.3, abs: 0.3 }, avoid: ['shoulder'], view: { box: tall, angle: 72 },
    frames: [
      f(change(STAND, { hands: undefined, bell: { hold: 'both', style: 'horns', grip: { el: 174, ext: 0.9 }, dir: [-0.6, 0.8, 0], elbow: [0.6, 0.2, 0.7] } }), 0.9, { title: 'Arms long', cue: 'Hold the horns overhead, ribs down.', hold: 0.25 }),
      f(change(STAND, { hands: undefined, bell: { hold: 'both', style: 'horns', grip: { chest: [-0.24, 0.3, 0] }, dir: [-0.5, -0.86, 0], elbow: [0.45, 1, 0.12] } }), 1.1, { title: 'Bend only the elbows', cue: 'Lower the bell behind your head. Elbows point forward and up.', hold: 0.2 }),
    ],
    say: ['Elbows still', 'Ribs down'], faults: [['Elbows drifting wide', 'Squeeze them toward your ears.']],
    why: 'Works the triceps in a stretched position, and helps your lockout.',
  },
};

// ---- Pull ----
const ROW = { hips: [-0.16, 0.745, 0], tilt: 58, head: -18, feet: { R: { x: -0.38, z: 0.12, yaw: -10, heel: 22 }, L: { x: 0.16, z: -0.12, yaw: 6 } }, hands: { L: { knee: [-0.05, 0.075, 0.01], flat: true, elbow: [-0.6, 0.3, 0.8] } } };
const BENT = { hips: [-0.25, 0.755, 0], tilt: 60, head: -20, feet: WIDE.feet };
const pull = {
  row: {
    name: 'One-arm row', tier: 1, sides: 2, reps: [6, 12], strain: 0.6, muscles: { lats: 1, upperback: 0.9, biceps: 0.6, forearms: 0.4, lowerback: 0.3, shoulders: 0.2 }, view: { box: [0, 1.4, 0.75], centre: -0.02, angle: 58 },
    frames: [
      f(change(ROW, { hands: { R: { el: 2, ab: 0, ext: 0.97, elbow: [-1, 0, 0.3] } }, bell: { hold: 'R', turn: 70 } }), 0.9, { title: 'Long arm', cue: 'Lean on your front thigh. Back flat, let the bell stretch your side.', hold: 0.2 }),
      f(change(ROW, { hands: { R: { hip: [0.14, 0.13, 0.13], elbow: [-1, -0.1, 0.25] } }, bell: { hold: 'R', turn: 85 } }), 0.75, { title: 'Elbow to your hip', cue: 'Pull toward your pocket, not your armpit. Shoulders stay square.', hold: 0.25 }),
    ],
    say: ['Elbow to your hip', 'Back flat', 'Slow down'], faults: [['Twisting to lift', 'Imagine a glass of water on your back.']],
    why: 'Balances all the pressing and keeps your shoulders happy.',
  },
  'two-hand-row': {
    name: 'Two-hand row', tier: 1, reps: [8, 15], strain: 0.45, muscles: { lats: 0.9, upperback: 1, biceps: 0.6, lowerback: 0.5, hamstrings: 0.3, forearms: 0.4 }, avoid: ['back'], view: { box: [0, 1.4, 0.7], angle: 66 },
    frames: [
      f(change(BENT, { bell: { ...hang(2, 0.94), elbow: [-1, 0, 0.5] } }), 0.9, { title: 'Hold the hinge', cue: 'Hips back, back flat, bell under your shoulders.', hold: 0.2 }),
      f(change(BENT, { bell: { hold: 'both', grip: { hip: [0.2, 0.17, 0] }, elbow: [-1, 0, 0.55] } }), 0.75, { title: 'Pull to your belly', cue: 'Squeeze your shoulder blades. Nothing else moves.', hold: 0.3 }),
    ],
    say: ['Squeeze', 'Stay in the hinge'], faults: [['Standing up as you pull', 'Less speed. Keep your chest over your toes.']],
    why: 'Pulls and holds a hinge at the same time.',
  },
  pullover: {
    name: 'Floor pullover', tier: 1, floor: true, reps: [8, 12], strain: 0.45, muscles: { lats: 1, chest: 0.5, triceps: 0.4, abs: 0.6 }, avoid: ['shoulder'], view: { box: [0, 1, 0.95], centre: -0.35, angle: 72 },
    frames: [
      f(change(SUPINE, { hands: undefined, bell: { hold: 'both', style: 'horns', grip: { el: 178, ext: 0.88, high: 70 }, dir: [-0.35, 0.94, 0], elbow: [-0.3, -0.4, 1] } }), 1.3, { title: 'Bell above your chest', cue: 'Hold it by the horns, arms long. Lower back touches the floor.', hold: 0.2 }),
      f(change(SUPINE, { hands: undefined, bell: { hold: 'both', style: 'horns', grip: { el: 262, ext: 0.88, high: 120 }, dir: [-1, 0.02, 0], elbow: [0.6, 0.3, 1] } }), 1.6, { title: 'Reach behind you', cue: 'Breathe in. Go only as far as your ribs stay down.', hold: 0.2 }),
    ],
    say: ['Ribs down', 'Breathe in as you reach'], faults: [['Back arching', 'Shorten the reach.'], ['Elbows bending', 'Keep them almost straight and move from the shoulders.']],
    why: 'Trains the lats without a pull-up bar, and opens stiff shoulders.',
  },
  curl: {
    name: 'Horn curl', tier: 1, reps: [8, 12], strain: 0.5, muscles: { biceps: 1, forearms: 0.7, shoulders: 0.2 }, view: { box: [0, 1.75, 0.5], angle: 62 },
    frames: [
      f(change(STAND, { hands: undefined, bell: { hold: 'both', style: 'horns', grip: { el: 14, ext: 0.86 }, dir: [0.35, -0.94, 0], elbow: [-1, -0.2, 0.3] } }), 1.1, { title: 'Arms long', cue: 'Hold the horns, elbows by your ribs.', hold: 0.2 }),
      f(change(STAND, { hands: undefined, bell: { ...GOBLET, dir: [0.25, -0.97, 0] } }), 1, { title: 'Curl to your chest', cue: 'Only your forearms move. Lower it for three counts.', hold: 0.3 }),
    ],
    say: ['Elbows still', 'Three counts down'], faults: [['Swinging your hips', 'Stand with your back against a wall.']],
    why: 'Direct arm work for a day when your legs need rest.',
  },
};

// ---- Carry ----
/** Walking on the spot, one stride per loop. `arms` stay the same. */
const walk = (more, first, second) => {
  // The free arm swings against the legs.
  const at = (r, l, y, arm) => change(STAND, { hips: [0, y, 0], feet: { R: { z: 0.09, yaw: -4, ...r }, L: { z: -0.09, yaw: 4, ...l } }, ...more, hands: { ...more.hands, L: { el: arm, ab: 12, ext: 0.95 } } });
  const front = { x: 0.24, point: -12, y: 0.01 }, under = { x: -0.02 }, behind = { x: -0.28, heel: 30 }, through = { x: -0.02, y: 0.1, point: 16 };
  return [
    f(at(front, behind, 0.872, 20), 0.3, { ease: 'lin', ...first }), f(at(under, through, 0.9, 6), 0.3, { ease: 'lin' }),
    f(at(behind, front, 0.872, -10), 0.3, { ease: 'lin', ...second }), f(at(through, under, 0.9, 6), 0.3, { ease: 'lin' }),
  ];
};
const carryView = { box: [0, 1.75, 0.55], angle: 40 };
const carry = {
  'suitcase-carry': {
    name: 'Suitcase carry', tier: 1, sides: 2, unit: 'seconds', onTheSpot: true, reps: [20, 45], strain: 0.5, cardio: 0.3, muscles: { obliques: 1, forearms: 0.9, upperback: 0.5, glutes: 0.4, calves: 0.3, abs: 0.4 }, view: carryView,
    frames: walk({ hands: { R: { el: 2, ab: 11, ext: 0.97 } }, bell: { hold: 'R', turn: 90 } }, { title: 'Walk tall', cue: 'Short, smooth steps. No room? March on the spot.' }, { title: 'Refuse to lean', cue: 'Shoulders level, bell never touches your leg.' }),
    say: ['Walk tall', 'Do not lean', 'Breathe'], faults: [['Leaning away', 'Reach the crown of your head to the ceiling.']],
    why: 'Grip, waist and posture in the most useful exercise there is.', cite: ['mcgill'],
  },
  'rack-carry': {
    name: 'Rack carry', tier: 2, sides: 2, unit: 'seconds', onTheSpot: true, reps: [20, 45], strain: 0.55, cardio: 0.3, muscles: { obliques: 0.9, abs: 0.7, upperback: 0.7, biceps: 0.3, glutes: 0.4, calves: 0.3 }, view: carryView,
    frames: walk({ hands: { R: RACKHAND }, bell: RACK }, { title: 'Bell in the rack', cue: 'Elbow on your ribs, wrist straight.' }, { title: 'Breathe behind the brace', cue: 'Small breaths while your belly stays firm.' }),
    say: ['Ribs down', 'Keep breathing'], faults: [['Leaning back', 'Bring your ribs over your hips.']], why: 'Teaches you to breathe while your trunk holds a load.',
  },
  'overhead-carry': {
    name: 'Overhead carry', tier: 3, after: ['press'], sides: 2, overhead: true, unit: 'seconds', onTheSpot: true, reps: [15, 40], strain: 0.65, cardio: 0.3, muscles: { shoulders: 1, upperback: 0.7, obliques: 0.7, triceps: 0.5, glutes: 0.3, calves: 0.3 }, avoid: ['shoulder'], view: { box: tall, angle: 40 },
    frames: walk({ hands: { R: LOCKOUT }, bell: OVER }, { title: 'Arm locked', cue: 'Biceps by your ear, shoulder away from your neck.' }, { title: 'Walk slowly', cue: 'Stop before the elbow bends or the ribs pop up.' }),
    say: ['Elbow locked', 'Slow steps'], faults: [['Elbow bends', 'Set the bell down and rest. Shorter is better.']], why: 'Builds shoulders that stay put.',
  },
  'goblet-march': {
    name: 'Goblet march', tier: 1, unit: 'seconds', reps: [30, 60], strain: 0.45, cardio: 0.6, muscles: { hipflexors: 0.9, abs: 0.8, glutes: 0.5, calves: 0.4, upperback: 0.4, quads: 0.3 }, view: { box: [0, 1.75, 0.55], angle: 46 },
    frames: [
      f(change(STAND, { hands: undefined, bell: GOBLET, hips: [0, TALL, -0.03], feet: { R: { x: 0.33, y: 0.4, z: 0.1, yaw: 0 }, L: { z: -0.08 } } }), 0.55, { title: 'Knee to hip height', cue: 'Stand tall on the other leg. The bell stays still.', hold: 0.2 }),
      f(change(STAND, { hands: undefined, bell: GOBLET }), 0.35, {}),
      f(change(STAND, { hands: undefined, bell: GOBLET, hips: [0, TALL, 0.03], feet: { L: { x: 0.33, y: 0.4, z: -0.1, yaw: 0 }, R: { z: 0.08 } } }), 0.55, { title: 'Switch', cue: 'Quiet feet, no swaying.', hold: 0.2 }),
      f(change(STAND, { hands: undefined, bell: GOBLET }), 0.35, {}),
    ],
    say: ['Tall', 'Quiet feet'], faults: [['Leaning back to lift the knee', 'Lift it lower and keep your ribs down.']], why: 'A carry for small rooms.',
  },
};

// ---- Core and skill ----
const UP = () => ({ hold: 'R', dir: 'over', turn: 40 });
const getup = (() => {
  const lie = { hips: [0, 0.1, 0], tilt: -90, head: 6, feet: { R: { x: 0.42, z: 0.16, yaw: -8 }, L: { x: 0.74, y: 0.01, z: -0.32, yaw: 20, point: -68 } }, hands: { R: { el: 180, ab: 0, ext: 0.98, elbow: [0, 0, 1] }, L: { at: [-0.34, 0.03, -0.58], flat: true, fingers: [0.4, 0, 1], elbow: [0.1, 0, 1] } }, bell: UP() };
  const elbow = { ...lie, hips: [0, 0.11, 0], tilt: -46, roll: -20, head: 8, hands: { R: { el: 176, ab: 6, ext: 0.98, elbow: [0, 0, 1] }, L: { at: [-0.16, 0.05, -0.56], flat: true, elbow: [-0.7, -1, 0.1] } } };
  const sit = { ...elbow, tilt: -26, roll: -12, hands: { ...elbow.hands, L: { at: [-0.2, 0.03, -0.5], flat: true, fingers: [-0.5, 0, 1], elbow: [-1, 0, 0.3] } } };
  const sweep = { hips: [-0.03, 0.47, -0.04], tilt: 8, roll: -62, head: 0, look: -20, feet: { R: { x: 0.42, z: 0.16, yaw: -8 }, L: { x: -0.36, z: -0.13, y: -0.02, step: 0.04, yaw: 20, point: 165, knee: [1, -0.3, -0.5] } }, hands: { R: { el: 178, ab: 4, ext: 0.98, elbow: [0, 0, 1] }, L: { at: [-0.2, 0.03, -0.5], flat: true, fingers: [-0.3, 0, 1], elbow: [-1, 0, 0.3] } }, bell: UP() };
  const kneel = { ...change(mirror(HALFKNEEL), { feet: { R: { z: 0.15, yaw: -8 } } }), hands: { R: LOCKOUT, L: SIDE }, bell: UP() };
  const stand = shift({ ...change(LOCKED, { feet: { L: { step: 0.08 } } }), bell: UP() }, 0.42);
  return [
    f(lie, 1.4, { title: 'Press it up', cue: 'Roll in, press with both hands if needed. Knee bent on the bell side, other limbs at 45°.', hold: 0.5 }),
    f(elbow, 1.2, { title: 'Up to your elbow', cue: 'Drive through the bent foot and roll onto your forearm. Eyes on the bell.', hold: 0.5 }),
    f(sit, 0.9, { title: 'Up to your hand', cue: 'Straighten the arm, chest proud, shoulder away from your ear.', hold: 0.5 }),
    f(sweep, 1.3, { title: 'Lift and sweep', cue: 'Raise your hips and thread the straight leg back to a kneeling position.', hold: 0.5 }),
    f(kneel, 1.2, { title: 'Kneel tall', cue: 'Take your hand off the floor. Both knees bent at right angles.', hold: 0.4 }),
    f(stand, 1.2, { title: 'Stand up', cue: 'Push through the front heel, feet together. Now do every step backwards.', hold: 0.7 }),
  ];
})();
const back = list => [...list, ...list.slice(1, -1).reverse().map(x => ({ ...x, title: undefined, hold: 0.25 }))];
const halo = [[0.17, 0.12, 0, [0.1, 1, 0]], [0.03, 0.34, 0.2, [-0.1, 0.55, 0.8]], [-0.16, 0.44, 0.17, [-0.6, 0.1, 0.5]], [-0.25, 0.29, 0, [-0.5, -0.86, 0]], [-0.16, 0.44, -0.17, [-0.6, 0.1, -0.5]], [0.03, 0.34, -0.2, [-0.1, 0.55, -0.8]]];
const TWIST = tw => ({ hips: [0, 0.11, 0], tilt: -34, bend: 6, head: 10, twist: tw, feet: { R: { x: 0.5, z: 0.1, yaw: -4 }, L: { x: 0.5, z: -0.1, yaw: 4 } }, bell: { hold: 'both', style: 'horns', grip: { chest: [0.2, -0.1, 0] }, elbow: [-0.3, -1, 0.5] } });
const EIGHT = (more) => ({ hips: [-0.24, 0.62, 0], tilt: 58, head: -20, feet: { R: { z: 0.27, yaw: -20 }, L: { z: -0.27, yaw: 20 } }, ...more });
const eightR = [
  f(EIGHT({ hands: { R: { at: [0.27, 0.42, 0.04] }, L: { el: 5, ab: 10, ext: 0.75 } }, bell: { hold: 'R', turn: 30 } }), 0.4, { ease: 'lin' }),
  f(EIGHT({ bell: { hold: 'both', grip: { at: [-0.06, 0.36, -0.03] }, dir: [-0.3, -0.95, 0], turn: 60 } }), 0.4, { ease: 'lin' }),
  f(EIGHT({ hands: { L: { at: [-0.16, 0.38, -0.33], elbow: [-0.6, 0, 1] }, R: { el: 15, ab: 0, ext: 0.75 } }, bell: { hold: 'L', dir: [-0.3, -0.9, 0.2], turn: 90 } }), 0.35, { ease: 'lin' }),
  f(EIGHT({ hands: { L: { at: [0.1, 0.42, -0.43], elbow: [-0.6, 0, 1] }, R: { el: 15, ab: 5, ext: 0.75 } }, bell: { hold: 'L', turn: 90 } }), 0.35, { ease: 'lin' }),
];
const FLYBUG = { ...SUPINE, hands: undefined };
const bug = (r, l, x, y, dir) => ({ ...FLYBUG, feet: { R: r, L: l }, bell: { hold: 'both', style: 'horns', grip: { at: [x, y, 0] }, dir, elbow: [0, -0.3, 1] } });
const tuck = z => ({ x: 0.4, y: 0.45, z, point: -70, knee: [-0.2, 1, 0] }), long = z => ({ x: 0.79, y: 0.1, z, point: -75, knee: [0, 1, 0] });
const WIDEPLANK = plank(change(PLANK, { feet: { R: { z: 0.24 }, L: { z: -0.24 } } }));
const drag = [
  f(change(WIDEPLANK, { bell: onFloor(-0.1, -0.27, 90) }), 0.5, { title: 'Wide plank', cue: 'Bell outside one hand. Feet wide, hips low.', hold: 0.2 }),
  f(change(WIDEPLANK, { hands: { R: { at: [-0.1, FLOOR, -0.27], elbow: [-0.5, 0, 1] } }, bell: { hold: 'R', turn: 90 } }), 0.6, { title: 'Reach under', cue: 'The far hand takes the handle. Hips stay level.', hold: 0.1 }),
  f(change(WIDEPLANK, { hands: { R: { at: [-0.1, FLOOR, 0.27], elbow: [-0.6, 0, 1] } }, bell: { hold: 'R', turn: 90 } }), 0.8, { title: 'Drag it through', cue: 'Slide the bell across without turning your hips.', hold: 0.1 }),
];
const BRIDGE = { ...SUPINE, hips: [-0.07, 0.355, 0], tilt: -121, head: 34 };
const LAP = { hold: 'both', grip: { hip: [0.185, 0.18, 0] }, dir: [1, 0.05, 0], elbow: [-0.6, 0, 1] };
const core = {
  'get-up': {
    name: 'Turkish get-up', tier: 3, after: ['half-get-up', 'reverse-lunge'], sides: 2, floor: true, overhead: true, pattern: 'skill', reps: [1, 2], strain: 0.8, muscles: { shoulders: 0.9, abs: 0.8, obliques: 0.9, glutes: 0.7, quads: 0.6, triceps: 0.5, upperback: 0.5 }, avoid: ['shoulder', 'knee', 'wrist'], view: { box: [0, 2.2, 0.95], centre: 0.05, angle: 48 },
    frames: back(getup), say: ['Eyes on the bell', 'Own every step', 'No hurry'], faults: [['Rushing', 'Pause for one breath in every position.'], ['Bent elbow', 'Practise with a shoe balanced on your fist until the arm stays locked.']],
    why: 'From lying to standing under a bell. A whole mobility and strength check in one slow rep.',
  },
  'half-get-up': {
    name: 'Half get-up', tier: 2, sides: 2, floor: true, pattern: 'skill', reps: [2, 5], strain: 0.6, muscles: { abs: 1, obliques: 0.9, shoulders: 0.7, triceps: 0.4, hipflexors: 0.4, upperback: 0.4 }, avoid: ['shoulder'], view: { box: [0, 1.4, 0.95], centre: 0, angle: 48 },
    frames: back(getup.slice(0, 3)), say: ['Eyes on the bell', 'Punch the ceiling'], faults: [['Pulling with your neck', 'Lead with your chest and push through the bent foot.']],
    why: 'The first three steps of the get-up, and the best sit-up you can do.',
  },
  windmill: {
    name: 'Windmill', tier: 4, after: ['press', 'half-get-up'], sides: 2, overhead: true, pattern: 'skill', reps: [3, 5], strain: 0.7, muscles: { obliques: 1, shoulders: 0.8, hamstrings: 0.6, glutes: 0.5, upperback: 0.4 }, avoid: ['shoulder', 'back'], view: { box: tall, angle: 16 },
    frames: [
      f({ hips: [0, 0.875, 0.02], look: -20, head: -25, feet: { R: { x: -0.04, z: 0.22, yaw: 28 }, L: { x: 0.06, z: -0.22, yaw: 42 } }, hands: { R: LOCKOUT, L: { el: 5, ab: 10, ext: 0.95 } }, bell: OVER }, 1.8, { title: 'Bell overhead, feet turned', cue: 'Both feet point about 45° away from the bell. Eyes on it all the way.', hold: 0.4 }),
      f({ hips: [-0.05, 0.845, 0.11], yaw: 42, tilt: 70, twist: -62, head: -4, look: -50, feet: { R: { x: -0.04, z: 0.22, yaw: 28 }, L: { x: 0.06, z: -0.22, yaw: 42 } }, hands: { R: { el: 180, ab: 0, ext: 0.98, elbow: [0, 0, 1] }, L: { at: [0.16, 0.29, -0.25], elbow: [-0.5, 0, 0.5] } }, bell: { hold: 'R', dir: [-0.6, -0.6, 0.5], turn: 40 } }, 2, { title: 'Push the hip out', cue: 'Fold into the hip under the bell. Free hand slides down the inside of the front leg.', hold: 0.4 }),
    ],
    say: ['Eyes on the bell', 'Hip out', 'Arm stays vertical'], faults: [['Bending sideways', 'It is a hinge with a turn. Send the hip back first.']], why: 'Strong and mobile at the same time: hips, waist and shoulder.',
  },
  halo: {
    name: 'Halo', tier: 1, warm: true, pattern: 'core', reps: [5, 8], strain: 0.3, muscles: { shoulders: 0.8, triceps: 0.4, abs: 0.4, upperback: 0.4 }, avoid: ['shoulder'], view: { box: [0, 2, 0.5], angle: 30 },
    frames: halo.map(([x, y, z, dir], i) => f(change(STAND, { hands: undefined, bell: { hold: 'both', style: 'horns', grip: { chest: [x, y, z], high: 40 }, dir, elbow: i > 1 && i < 5 ? [0.6, 0.8, 0.5] : [0.3, -0.5, 0.7] } }), i % 3 ? 0.35 : 0.5, { ease: 'lin', ...[{ title: 'Bell upside down', cue: 'Hold the horns in front of your chest.' }, { title: 'Circle close', cue: 'Pass your ear, like taking off a tight sweater.' }, {}, { title: 'Around the back', cue: 'Elbows up, ribs down, head still. Change direction every rep.' }, {}, {}][i] })),
    say: ['Ribs down', 'Head still'], faults: [['Moving your head', 'Make the circle a bit wider and slower.']], why: 'Loosens the shoulders with a light load. A classic opener.',
  },
  slingshot: {
    name: 'Around the body', tier: 1, warm: true, pattern: 'core', reps: [8, 12], strain: 0.3, cardio: 0.3, muscles: { obliques: 0.7, forearms: 0.7, abs: 0.5, shoulders: 0.3, glutes: 0.2 }, view: { box: [0, 1.75, 0.55], angle: 30 },
    frames: [
      f(change(STAND, { hands: undefined, bell: { hold: 'both', grip: { hip: [0.25, -0.02, 0] }, dir: [0.3, -0.95, 0], elbow: [-0.6, -0.2, 0.6] } }), 0.4, { ease: 'lin', title: 'Pass in front', cue: 'Both hands meet on the handle.' }),
      f(change(STAND, { hands: { R: { el: 0, ab: 20, ext: 0.95 }, L: SIDE }, bell: { hold: 'R', dir: [0, -0.95, 0.3], turn: 90 } }), 0.4, { ease: 'lin' }),
      f(change(STAND, { hands: undefined, bell: { hold: 'both', grip: { hip: [-0.22, -0.04, 0] }, dir: [-0.3, -0.95, 0], turn: 180, elbow: [-0.8, 0, 0.9] } }), 0.4, { ease: 'lin', title: 'Pass behind', cue: 'Hips stay still. Change direction halfway.' }),
      f(change(STAND, { hands: { L: { el: 0, ab: 20, ext: 0.95 }, R: SIDE }, bell: { hold: 'L', dir: [0, -0.95, 0.3], turn: 270 } }), 0.4, { ease: 'lin' }),
    ],
    say: ['Hips still', 'Tall'], faults: [['Hips swaying', 'Squeeze your glutes and slow down.']], why: 'Coordination and grip while your trunk stays quiet.',
  },
  'figure-eight': {
    name: 'Figure eight', tier: 2, after: ['deadlift'], pattern: 'core', reps: [6, 12], strain: 0.5, cardio: 0.6, muscles: { glutes: 0.6, hamstrings: 0.6, obliques: 0.7, lowerback: 0.6, forearms: 0.7, quads: 0.4 }, avoid: ['back'], view: { box: [0, 1.4, 0.7], angle: 28 },
    frames: [...eightR.map((x, i) => ({ ...x, ...[{ title: 'Low hinge', cue: 'Wide feet, flat back, bell in front.' }, { title: 'Hand it through', cue: 'Pass it between your legs to the other hand behind you.' }, {}, { title: 'Around the leg', cue: 'Bring it back to the front and go through again.' }][i] })), ...eightR.map(x => ({ ...x, pose: mirror(x.pose) }))],
    say: ['Back flat', 'Smooth'], faults: [['Rounding down to the bell', 'Bend your knees more, not your back.']], why: 'A playful way to spend time in the hinge.',
  },
  'russian-twist': {
    name: 'Seated twist', tier: 1, floor: true, pattern: 'core', reps: [10, 20], strain: 0.4, beats: 2, muscles: { obliques: 1, abs: 0.8, hipflexors: 0.4 }, avoid: ['back'], view: { box: [0, 1.1, 0.7], centre: 0.1, angle: 34 },
    frames: [f(TWIST(-42), 0.8, { title: 'Lean back, turn', cue: 'Turn your chest, not only your arms. Heels may stay down.', hold: 0.15 }), f(TWIST(42), 0.8, { title: 'And across', cue: 'Bell stays in front of your breastbone.', hold: 0.15 })],
    say: ['Turn your chest', 'Long spine'], faults: [['Rounding and rushing', 'Sit taller and slow down.']], why: 'Turning strength. Go light and controlled.',
  },
  'dead-bug': {
    name: 'Dead bug pullover', tier: 1, floor: true, pattern: 'core', reps: [6, 10], strain: 0.4, beats: 2, muscles: { abs: 1, lats: 0.4, hipflexors: 0.5, obliques: 0.4 }, view: { box: [0, 1.05, 1], centre: -0.05, angle: 70 },
    frames: [
      f(bug(tuck(0.1), tuck(-0.1), -0.5, 0.62, [-0.35, 0.94, 0]), 1.1, { title: 'Knees over hips', cue: 'Press your lower back into the floor. It stays there.', hold: 0.15 }),
      f(bug(long(0.1), tuck(-0.1), -0.9, 0.42, [-0.95, 0.3, 0]), 1.3, { title: 'Reach long', cue: 'One leg and the bell move away from each other. Breathe out.', hold: 0.2 }),
      f(bug(tuck(0.1), tuck(-0.1), -0.5, 0.62, [-0.35, 0.94, 0]), 1.1, {}), f(bug(tuck(0.1), long(-0.1), -0.9, 0.42, [-0.95, 0.3, 0]), 1.3, { hold: 0.2 }),
    ],
    say: ['Lower back down', 'Breathe out'], faults: [['Back lifts off', 'Reach less far, or move only the leg.']], why: 'Teaches your trunk to stay still while arms and legs move.',
  },
  'plank-drag': {
    name: 'Plank drag', tier: 2, floor: true, pattern: 'core', reps: [6, 12], strain: 0.6, beats: 2, muscles: { abs: 1, obliques: 0.9, shoulders: 0.5, lats: 0.5, triceps: 0.3 }, avoid: ['wrist', 'shoulder'], view: { box: low, centre: -0.45, angle: 38 },
    frames: [...drag, ...drag.map(x => ({ ...x, pose: mirror(x.pose), title: undefined }))], say: ['Hips level', 'Belly tight'], faults: [['Hips rocking', 'Move your feet wider and drag slower.']], why: 'A plank that tries to twist you.',
  },
  'glute-bridge': {
    name: 'Weighted bridge', tier: 1, floor: true, pattern: 'hinge', reps: [10, 20], strain: 0.4, muscles: { glutes: 1, hamstrings: 0.6, abs: 0.2 }, view: { box: [0, 0.95, 0.9], centre: 0, angle: 70 },
    frames: [f(change(SUPINE, { hands: undefined, bell: LAP }), 0.9, { title: 'Bell on your hips', cue: 'Feet flat, close enough to nearly touch with your fingers.', hold: 0.15 }), f({ ...BRIDGE, hands: undefined, bell: LAP }, 0.8, { title: 'Drive the hips up', cue: 'Push through your heels, ribs down, hold the squeeze.', hold: 0.7 })],
    say: ['Squeeze', 'Ribs down'], faults: [['Feeling it in your back', 'Tuck your tailbone before you lift.']], why: 'Glutes without loading your back.',
  },
  'sit-up-press': {
    name: 'Sit-up and press', tier: 2, floor: true, pattern: 'core', reps: [5, 10], strain: 0.6, muscles: { abs: 1, hipflexors: 0.6, shoulders: 0.6, triceps: 0.4 }, avoid: ['back', 'shoulder'], view: { box: [0, 1.4, 0.9], centre: -0.05, angle: 62 },
    frames: [
      f(change(SUPINE, { hands: undefined, bell: { hold: 'both', style: 'horns', grip: { chest: [0.16, 0.02, 0] }, dir: [0.8, 0.6, 0], elbow: [-0.6, -0.8, 0.6] } }), 1.2, { title: 'Bell on your chest', cue: 'Knees bent, feet flat.', hold: 0.15 }),
      f({ hips: [0, 0.11, 0], tilt: -14, feet: SUPINE.feet, bell: { hold: 'both', style: 'horns', grip: { chest: [0.16, 0.02, 0] }, dir: [0.3, -0.95, 0], elbow: [-0.1, -1, 0.3] } }, 1, { title: 'Roll up', cue: 'One vertebra at a time, bell stays close.' }),
      f({ hips: [0, 0.11, 0], tilt: -6, feet: SUPINE.feet, bell: { hold: 'both', style: 'horns', grip: { el: 172, ext: 0.9 }, dir: [0.5, -0.86, 0], elbow: [0.5, 0, 0.8] } }, 0.7, { title: 'Press tall', cue: 'Finish with straight arms over your head, then reverse it.', hold: 0.25 }),
      f({ hips: [0, 0.11, 0], tilt: -14, feet: SUPINE.feet, bell: { hold: 'both', style: 'horns', grip: { chest: [0.16, 0.02, 0] }, dir: [0.3, -0.95, 0], elbow: [-0.1, -1, 0.3] } }, 0.6, {}),
    ],
    say: ['Slow down', 'Press tall'], faults: [['Feet fly up', 'Push your heels into the floor.']], why: 'Abs and shoulders in one smooth line.',
  },
};

const tag = (list, pattern) => Object.fromEntries(Object.entries(list).map(([id, m]) => [id, { pattern, ...m }]));
export const STRENGTH = { ...tag(hinge, 'hinge'), ...tag(squat, 'squat'), ...tag(push, 'push'), ...tag(pull, 'pull'), ...tag(carry, 'carry'), ...core };
