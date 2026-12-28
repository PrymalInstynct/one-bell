// Warm-up drills and stretches. No bell needed, except for the prying squat.
import { ALLFOURS, GOBLET, HALFKNEEL, ONHIP, SIDE, SQUAT, STAND, SUPINE, WIDE, both, change, plank, straight } from '../figure/poses.js';
import { BODY, mirror } from '../figure/solve.js';

const f = (pose, d = 0.8, more = {}) => ({ pose, d, ...more });
const low = [0, 1.05, 0.95], tall = [0, 2.25, 0.6];
const flat = (x, z, elbow = [-0.3, -1, 0.4]) => ({ at: [x, 0.03, z], flat: true, elbow });
const shin = (x, z, up = -1) => ({ x, y: -0.02, z, point: 165, knee: [1, up, 0] });

// ---- Warm-up ----
const FOLD = { hips: [-0.1, 0.86, 0], tilt: 101, bend: 44, head: 10, feet: { R: { x: 0, z: 0.12, yaw: -4 }, L: { x: 0, z: -0.12, yaw: 4 } }, hands: { R: flat(0.24, 0.17), L: flat(0.24, -0.17) } };
const DEEP = change(HALFKNEEL, { hips: [-0.075, 0.43, 0], feet: { R: { x: -0.7, z: 0.1, heel: 70, knee: [0.3, -1, 0] }, L: { x: 0.36, z: -0.13, yaw: 6 } } });
/** Hands `right` and `left` metres in front of the feet, legs long: from a fold through a pike to a plank. */
const handWalk = (right, left) => {
  const x = Math.min(right, left) + 0.3 * Math.abs(right - left), low = Math.min(1, Math.max(0, (x - 0.85) / 0.55)), heel = 72 * Math.min(1, Math.max(0, (x - 0.5) / 0.9)), h = (heel * Math.PI) / 180;
  const ankle = [-BODY.ball * Math.cos(h) + BODY.ankle * Math.sin(h) + BODY.ball, BODY.ball * Math.sin(h) + BODY.ankle * Math.cos(h)], leg = 0.824, trunk = BODY.lumbar + BODY.waist + BODY.chest, arm = 0.505 + 0.035 * low;
  const hipAt = a => [ankle[0] + leg * Math.sin(a), ankle[1] + leg * Math.cos(a)], far = a => Math.hypot(x - hipAt(a)[0], hipAt(a)[1] - 0.03);
  let pike = -0.14; while (far(pike) > trunk + arm - 0.03) pike += 0.01;
  const hips = hipAt(pike + (1.24 - pike) * low * low * (3 - 2 * low)), d = Math.min(Math.hypot(x - hips[0], hips[1] - 0.03), trunk + arm - 0.001);
  // The shoulder is where trunk and arm meet, above the line from hip to hand.
  const line = Math.atan2(x - hips[0], 0.03 - hips[1]), open = Math.acos((trunk * trunk + d * d - arm * arm) / (2 * trunk * d));
  const round = 26 * (1 - low); // the back takes over what the hips cannot fold
  const foot = z => ({ x: 0, z, yaw: 0, heel, knee: [1, -0.1, 0] });
  return { hips: [...hips, 0], tilt: ((line - open) * 180) / Math.PI - round * 0.6, bend: round, head: 6 - 10 * low, feet: { R: foot(0.12), L: foot(-0.12) }, hands: { R: { ...flat(right, 0.18), step: 0.05 }, L: { ...flat(left, -0.18), step: 0.05 } } };
};
const JACK = { hop: 0.05, hips: [0, 0.86, 0], feet: { R: { z: 0.42, yaw: -20 }, L: { z: -0.42, yaw: 20 } }, hands: both({ el: 0, ab: 164, ext: 0.97, elbow: [0, 0.2, 1] }) };
const circle = [[178, 8], [252, 24], [340, 24], [90, 6]];
const warm = {
  'hip-hinge-drill': {
    name: 'Hip hinge drill', for: ['hinge'], reps: [8, 10], muscles: { hamstrings: 0.7, glutes: 0.7, lowerback: 0.3 }, view: { angle: 74 },
    frames: [
      f(change(WIDE, { hands: both(ONHIP) }), 1, { title: 'Hands in your hip crease', cue: 'Stand tall, knees soft.', hold: 0.3 }),
      f(change(WIDE, { hips: [-0.22, 0.79, 0], tilt: 66, head: -20, hands: both(ONHIP) }), 1.3, { title: 'Push your hips back', cue: 'Close the hips on your hands like a car door behind you. Back stays long.', hold: 0.3 }),
    ],
    say: ['Hips back', 'Long back'], why: 'Rehearses the pattern behind every swing and deadlift.',
  },
  'prying-squat': {
    name: 'Prying squat', for: ['squat'], unit: 'seconds', reps: [30, 45], muscles: { adductors: 0.8, glutes: 0.5, quads: 0.5 }, avoid: ['knee'], view: { angle: 30, box: [0, 1.4, 0.65] },
    frames: [
      f(change(SQUAT, { hips: [-0.16, 0.41, 0.06], roll: 5, bell: GOBLET }), 1.3, { title: 'Sit deep', cue: 'Hold the bell at your chest, or hold a door frame without it.', hold: 0.3 }),
      f(change(SQUAT, { hips: [-0.16, 0.41, -0.06], roll: -5, bell: GOBLET }), 1.3, { title: 'Rock side to side', cue: 'Elbows gently push the knees out. Breathe low into your belly.', hold: 0.3 }),
    ],
    say: ['Breathe low', 'Knees out'], why: 'Opens hips and ankles in the position you are about to load.',
  },
  'cat-cow': {
    name: 'Cat and cow', for: ['hinge', 'core', 'pull'], reps: [6, 8], muscles: { lowerback: 0.5, abs: 0.4, upperback: 0.4 }, view: { box: low, centre: -0.4, angle: 76 },
    frames: [
      f(change(ALLFOURS, { hips: [-0.47, 0.5, 0], tilt: 46, bend: 64, head: 32 }), 1.8, { title: 'Round up', cue: 'Breathe out, push the floor away, tuck your chin.', hold: 0.4 }),
      f(change(ALLFOURS, { hips: [-0.49, 0.5, 0], tilt: 112, bend: -42, head: -40 }), 1.8, { title: 'Open the chest', cue: 'Breathe in, lift your chest and tailbone.', hold: 0.4 }),
    ],
    say: ['Move with your breath'], why: 'Wakes up the spine, one vertebra at a time.',
  },
  'bird-dog': {
    name: 'Bird dog', for: ['hinge', 'core', 'carry'], reps: [5, 6], beats: 2, muscles: { glutes: 0.6, lowerback: 0.5, abs: 0.5, shoulders: 0.4 }, view: { box: low, centre: -0.42, angle: 70 },
    frames: (() => {
      const out = change(ALLFOURS, { feet: { L: { x: -1.322, y: 0.45, z: -0.11, point: 105, knee: [0, -1, 0], swing: true } }, hands: { R: { el: 92, ab: 4, ext: 0.985, flat: true, elbow: [-0.3, -1, 0.2] } } });
      const base = f(ALLFOURS, 1.1, { hold: 0.15 });
      return [{ ...base, title: 'Hands under shoulders', cue: 'Knees under your hips, back flat like a table.' }, f(out, 1.3, { title: 'Reach long', cue: 'Opposite arm and leg. Reach far rather than high, hips stay level.', hold: 1 }), base, f(mirror(out), 1.3, { hold: 1 })];
    })(),
    say: ['Hips level', 'Reach long'], why: 'One of the three trunk exercises McGill recommends to nearly everyone.',
  },
  inchworm: {
    name: 'Inchworm', for: ['push', 'core', 'hinge'], reps: [4, 6], muscles: { hamstrings: 0.6, abs: 0.6, shoulders: 0.5 }, avoid: ['wrist'], view: { box: [0, 1.75, 1.15], centre: 0.65, angle: 78 },
    frames: (() => {
      const steps = [[0.45, 0.3], [0.45, 0.62], [0.78, 0.62], [0.78, 0.95], [1.1, 0.95], [1.1, 1.24], [1.38, 1.24], [1.38, 1.38]].map(x => handWalk(...x)), last = steps.pop();
      return [
        f({ ...STAND, feet: FOLD.feet }, 1.2, { title: 'Stand tall', cue: 'Feet under your hips.', hold: 0.2 }), f(FOLD, 1.3, { title: 'Fold down', cue: 'Bend your knees as much as you need.', hold: 0.2 }),
        ...steps.map((p, i) => f(p, 0.45, i === 2 ? { title: 'Walk your hands out', cue: 'Small steps, belly tight.' } : {})),
        f(last, 0.5, { title: 'Plank', cue: 'One line from head to heels. Then walk back.', hold: 0.5 }),
        ...steps.reverse().map(p => f(p, 0.45)), f(FOLD, 0.6, { hold: 0.1 }),
      ];
    })(),
    say: ['Small steps', 'Belly tight'], why: 'Warms hamstrings, shoulders and trunk in one drill.',
  },
  'worlds-greatest-stretch': {
    name: "World's greatest stretch", for: ['squat', 'hinge', 'skill', 'push'], sides: 2, reps: [3, 5], muscles: { hipflexors: 0.8, upperback: 0.6, adductors: 0.5, obliques: 0.4 }, view: { box: [0, 1.6, 0.95], centre: -0.1, angle: 40 },
    frames: (() => {
      const base = { hips: [-0.12, 0.44, 0], tilt: 42, bend: 48, head: -14, feet: { R: { x: -0.94, z: 0.1, heel: 66, knee: [0.2, -1, 0] }, L: { x: 0.3, z: -0.2, yaw: 6, knee: [1, 0.6, -0.2] } } }, long = straight(base, ['R']);
      return [
        f({ ...long, hands: { R: flat(0.33, 0.15), L: flat(0.33, -0.08) } }, 1.3, { title: 'Long lunge', cue: 'Both hands inside your front foot, back leg long.', hold: 0.4 }),
        f({ ...long, twist: 27, look: 10, hands: { R: flat(0.33, 0.15), L: { el: 0, ab: 80, ext: 0.9, elbow: [-0.5, 1, 0.2] } } }, 0.8, { ease: 'in' }),
        f({ ...long, twist: 46, look: 24, hands: { R: flat(0.33, 0.15), L: { el: 0, ab: 172, ext: 0.97, elbow: [-0.5, 1, 0.2] } } }, 0.8, { ease: 'out', title: 'Open to the ceiling', cue: 'Turn toward the front leg and follow your hand with your eyes.', hold: 0.7 }),
        f({ ...long, twist: 27, look: 10, hands: { R: flat(0.33, 0.15), L: { el: 0, ab: 80, ext: 0.9, elbow: [-0.5, 1, 0.2] } } }, 0.8, { ease: 'in' }),
      ];
    })(),
    say: ['Long back leg', 'Follow your hand'], why: 'Hips, hamstrings and upper back at once. It earns its name.',
  },
  'open-book': {
    name: 'Kneeling thread and open', for: ['push', 'pull', 'skill'], sides: 2, reps: [5, 6], muscles: { upperback: 0.8, obliques: 0.4, shoulders: 0.4 }, view: { box: low, centre: -0.3, angle: 34 },
    frames: [
      f(change(ALLFOURS, { tilt: 92, twist: 46, bend: 14, head: 8, hands: { R: { at: [-0.06, 0.05, -0.36], elbow: [-0.6, 0.2, 0.6] }, L: flat(0.02, -0.16) } }), 1.4, { title: 'Thread under', cue: 'Slide one arm under your chest. Hips stay over your knees.', hold: 0.3 }),
      f(change(ALLFOURS, { twist: -10, hands: { R: { el: 0, ab: 70, ext: 0.94, elbow: [-0.5, 1, 0.2] }, L: flat(0.02, -0.16) } }), 0.9, { ease: 'in' }),
      f(change(ALLFOURS, { twist: -54, look: -20, hands: { R: { el: 0, ab: 172, ext: 0.97, elbow: [-0.5, 1, 0.2] }, L: flat(0.02, -0.16) } }), 0.8, { ease: 'out', title: 'Open up', cue: 'Reach to the ceiling and look at your hand. Breathe out.', hold: 0.5 }),
      f(change(ALLFOURS, { twist: -10, hands: { R: { el: 0, ab: 70, ext: 0.94, elbow: [-0.5, 1, 0.2] }, L: flat(0.02, -0.16) } }), 0.9, { ease: 'in' }),
    ],
    say: ['Hips still', 'Breathe out as you open'], why: 'Turns the upper back, so your lower back does not have to.',
  },
  'ankle-rock': {
    name: 'Ankle rock', for: ['squat'], sides: 2, reps: [8, 10], muscles: { calves: 0.8 }, view: { box: [0, 1.5, 0.7], centre: 0, angle: 78 },
    frames: [
      f(change(HALFKNEEL, { hands: { L: { knee: [0.02, 0.07, 0], flat: true }, R: SIDE } }), 1.1, { title: 'Half kneel', cue: 'Front foot flat, hand on your knee.', hold: 0.15 }),
      f(change(HALFKNEEL, { hips: [0.14, 0.46, 0], hands: { L: { knee: [0.02, 0.07, 0], flat: true }, R: SIDE } }), 1.1, { title: 'Knee over toes', cue: 'Glide forward until the heel wants to lift. It does not.', hold: 0.4 }),
    ],
    say: ['Heel down'], why: 'Free ankles make a deep squat possible.',
  },
  'leg-swing': {
    name: 'Leg swing', for: ['hinge', 'squat'], sides: 2, reps: [10, 12], muscles: { hipflexors: 0.6, hamstrings: 0.6, glutes: 0.4 }, view: { box: [0, 1.75, 0.8], angle: 78 },
    frames: [
      f(change(STAND, { hips: [0, 0.905, -0.03], tilt: 6, feet: { R: { x: -0.4, y: 0.13, z: 0.12, point: 35, yaw: 0, knee: [1, -0.2, 0], swing: true }, L: { z: -0.08 } }, hands: { R: { el: 45, ab: 12, ext: 0.92 }, L: { el: 20, ab: 60, ext: 0.95 } } }), 0.6, { title: 'Swing back', cue: 'Hold a wall if you like. Trunk stays tall.' }),
      f(change(STAND, { hips: [0, 0.905, -0.03], tilt: -3, feet: { R: { x: 0.655, y: 0.365, z: 0.12, point: -35, yaw: 0, swing: true }, L: { z: -0.08 } }, hands: { R: { el: -28, ab: 12, ext: 0.95 }, L: { el: 20, ab: 60, ext: 0.95 } } }), 0.6, { title: 'Swing forward', cue: 'Loose and easy, a little higher each time.' }),
    ],
    say: ['Loose', 'Tall trunk'], why: 'Moving stretches before training help power a little. Long still ones cost some.', cite: ['behm'],
  },
  'arm-circle': {
    name: 'Arm circles', for: ['push', 'pull', 'carry'], reps: [8, 10], muscles: { shoulders: 0.7, upperback: 0.4, chest: 0.3 }, view: { box: tall, angle: 52 },
    frames: circle.map(([el, ab], i) => f(change(STAND, { hands: both({ el: el, ab, ext: 0.97, elbow: [0, 0, 1] }) }), 0.6, { ease: 'lin', ...[{ title: 'Reach up', cue: 'Long arms, brush your ears.' }, { title: 'Open back', cue: 'Big circles without arching your back. Then change direction.' }, {}, {}][i] })),
    say: ['Big circles', 'Ribs down'], why: 'Warms the shoulder in its whole range.',
  },
  'jumping-jack': {
    name: 'Jumping jack', for: ['hinge', 'squat', 'push', 'pull', 'carry', 'core', 'skill'], unit: 'seconds', reps: [30, 45], muscles: { calves: 0.6, shoulders: 0.5, glutes: 0.3 }, avoid: ['knee'], view: { box: tall, angle: 14 },
    frames: [f(change(STAND, { hop: 0.05, feet: { R: { z: 0.09 }, L: { z: -0.09 } }, hands: both({ el: 0, ab: 9, ext: 0.97 }) }), 0.36, { title: 'Feet together', cue: 'Land softly on the balls of your feet.' }), f(JACK, 0.36, { title: 'Out and up', cue: 'Too jumpy? Step out one side at a time.' })],
    say: ['Soft feet'], why: 'Raises your temperature, which is the part of a warm-up that matters most.',
  },
  'bodyweight-bridge': {
    name: 'Glute bridge', for: ['hinge', 'squat', 'skill'], reps: [10, 12], muscles: { glutes: 1, hamstrings: 0.5 }, view: { box: low, centre: 0, angle: 72 },
    frames: [f(SUPINE, 0.9, { title: 'Feet flat', cue: 'Heels close, arms by your sides.', hold: 0.15 }), f({ ...SUPINE, hips: [-0.07, 0.355, 0], tilt: -121, head: 34 }, 0.9, { title: 'Lift and squeeze', cue: 'Straight line from knees to shoulders. Two seconds at the top.', hold: 1 })],
    say: ['Squeeze', 'Ribs down'], why: 'Reminds your glutes that they are the engine.',
  },
};

// ---- Stretches: slow, held, for after the work ----
/** Settle in, then breathe: a small movement around the held position. */
const held = (a, b, first, second) => [f(a, 2.4, { hold: 0.6, ...first }), f(b, 2.4, { hold: 1.4, ...second })];
const WALLCALF = { hips: [-0.04, 0.83, 0], tilt: 14, feet: { R: { x: -0.385, z: 0.1, yaw: 0 }, L: { x: 0.26, z: -0.1, yaw: 0 } }, hands: both({ at: [0.52, 1.34, 0.17], flat: true, fingers: [0.05, 1, 0], elbow: [0, -1, 0.3] }) };
const stretch = {
  'hip-flexor-stretch': {
    name: 'Kneeling hip flexor stretch', sides: 2, muscles: { hipflexors: 1, quads: 0.5 }, view: { box: [0, 1.75, 0.75], centre: 0, angle: 72 },
    frames: held(change(DEEP, { hips: [-0.2, 0.455, 0], hands: { L: ONHIP, R: SIDE } }), change(DEEP, { tilt: -4, hands: { L: ONHIP, R: { el: 174, ab: 6, ext: 0.97 } } }), { title: 'Tuck first', cue: 'Half kneel, squeeze the glute of the kneeling side.' }, { title: 'Glide forward', cue: 'Reach that arm up. You feel the front of the hip, not your back.' }), why: 'Undoes sitting, and lets your hips finish the swing.',
  },
  'hamstring-stretch': {
    name: 'Hamstring stretch', sides: 2, muscles: { hamstrings: 1, calves: 0.4 }, view: { box: [0, 1.6, 0.8], centre: 0, angle: 74 },
    frames: held(
      { hips: [-0.136, 0.845, 0], tilt: 22, feet: { R: { x: 0.18, z: 0.1, yaw: 0, point: -16 }, L: { x: -0.1, z: -0.1, yaw: 6 } }, hands: both(ONHIP) },
      { hips: [-0.268, 0.775, 0], tilt: 62, head: -14, feet: { R: { x: 0.18, z: 0.1, yaw: 0, point: -22 }, L: { x: -0.1, z: -0.1, yaw: 6 } }, hands: both(ONHIP) },
      { title: 'One heel forward', cue: 'Front leg straight, toes up.' }, { title: 'Bow with a flat back', cue: 'Push your hips back until the back of the thigh pulls.' }), why: 'Eases the muscles that worked in every hinge.',
  },
  'figure-four': {
    name: 'Figure four', sides: 2, muscles: { glutes: 1, adductors: 0.3 }, view: { box: low, centre: 0, angle: 46 },
    frames: held(
      { ...SUPINE, feet: { R: { x: 0.4, y: 0.32, z: -0.07, yaw: -70, point: 0, knee: [0.2, 0.7, 1] }, L: { x: 0.42, z: -0.13, yaw: 0 } } },
      { ...SUPINE, head: 8, feet: { R: { x: 0.0, y: 0.5, z: -0.08, yaw: -20, point: -40, knee: [0, 0.6, 1] }, L: { x: 0.35, y: 0.5, z: -0.12, yaw: 0, point: -60, knee: [-0.3, 1, 0] } }, hands: { R: { at: [0.03, 0.33, -0.03], elbow: [0, 0, 1] }, L: { at: [0.03, 0.33, -0.18], elbow: [0, 0, 1] } } },
      { title: 'Ankle on knee', cue: 'Lie down and cross one ankle over the other knee.' }, { title: 'Pull it in', cue: 'Hold behind the thigh. Head and shoulders relax.' }), why: 'Reaches deep into the glutes.',
  },
  'childs-pose': {
    name: "Child's pose", muscles: { lats: 0.8, lowerback: 0.8, shoulders: 0.4 }, view: { box: low, centre: -0.45, angle: 66 },
    frames: (() => {
      const kneel = change(ALLFOURS, { feet: { R: shin(-0.95, 0.17), L: shin(-0.95, -0.17) } }), sit = { hips: [-0.91, 0.225, 0], tilt: 76, bend: 28, head: 0, feet: { R: shin(-0.95, 0.17, 0), L: shin(-0.95, -0.17, 0) }, hands: { R: { ...flat(0.1, 0.18), step: 0.03 }, L: { ...flat(0.1, -0.18), step: 0.03 } } };
      const between = f(change(kneel, { hips: [-0.775, 0.425, 0], tilt: 86, bend: 12, hands: { R: flat(0.06, 0.18), L: flat(0.06, -0.18) } }), 1.2, { ease: 'in' }); // the hips turn around the knees
      return [f(kneel, 1.2, { ease: 'out', hold: 0.6, title: 'All fours', cue: 'Knees a little apart.' }), between, f(sit, 1.2, { ease: 'out', hold: 1.4, title: 'Sit back, reach far', cue: 'Forehead toward the floor. Breathe into your back.' }), between];
    })(), why: 'Long lats, long back, slow breath.',
  },
  cobra: {
    name: 'Cobra', muscles: { abs: 0.8, chest: 0.5, hipflexors: 0.5 }, avoid: ['back'], view: { box: low, centre: -0.1, angle: 74 },
    frames: held(
      { hips: [0, 0.11, 0], tilt: 89, head: -6, feet: { R: { x: -0.8275, y: -0.02, z: 0.1, point: 165, knee: [0.1, -1, 0] }, L: { x: -0.8275, y: -0.02, z: -0.1, point: 165, knee: [0.1, -1, 0] } }, hands: { R: flat(0.34, 0.26, [-0.4, -1, 0.3]), L: flat(0.34, -0.26, [-0.4, -1, 0.3]) } },
      { hips: [0, 0.12, 0], tilt: 74, bend: -46, head: -8, feet: { R: { x: -0.8275, y: -0.02, z: 0.1, point: 165, knee: [0.1, -1, 0] }, L: { x: -0.8275, y: -0.02, z: -0.1, point: 165, knee: [0.1, -1, 0] } }, hands: { R: flat(0.34, 0.26, [-0.4, -1, 0.3]), L: flat(0.34, -0.26, [-0.4, -1, 0.3]) } },
      { title: 'Lie on your belly', cue: 'Hands beside your ribs.' }, { title: 'Peel your chest up', cue: 'Hips stay heavy, shoulders away from your ears. Only as high as feels good.' }), why: 'Opens the front after bracing hard.',
  },
  'shoulder-stretch': {
    name: 'Cross-body shoulder stretch', sides: 2, muscles: { shoulders: 1, upperback: 0.6 }, view: { box: [0, 1.75, 0.5], angle: 24 },
    frames: held(change(STAND, { hands: { R: { el: 80, ab: 0, ext: 0.95 }, L: SIDE } }), change(STAND, { hands: { R: { chest: [0.16, 0.05, -0.3], elbow: [0.3, 0, 1] }, L: { chest: [0.24, 0.05, -0.05], elbow: [0.3, -0.7, 0.8] } } }), { title: 'Arm in front', cue: 'Stand tall, shoulders low.' }, { title: 'Pull it across', cue: 'Press above the elbow with the other arm.' }), why: 'Relief for shoulders that pressed and held.',
  },
  'triceps-stretch': {
    name: 'Overhead triceps stretch', sides: 2, muscles: { triceps: 1, lats: 0.5 }, view: { box: [0, 2, 0.5], angle: 20 },
    frames: held(change(STAND, { hands: { R: { el: 178, ab: 6, ext: 0.96 }, L: SIDE } }), change(STAND, { side: -7, hands: { R: { chest: [-0.24, 0.17, 0.04], high: 170, elbow: [0, 1, 0.12] }, L: { chest: [-0.06, 0.47, -0.05], high: 150, elbow: [0.2, 0.7, 1] } } }), { title: 'Reach up', cue: 'One arm to the ceiling.' }, { title: 'Hand down your back', cue: 'Nudge the elbow in with the other hand. Ribs stay down.' }), why: 'For arms that locked out all day.',
  },
  'calf-stretch': {
    name: 'Calf stretch', sides: 2, muscles: { calves: 1 }, view: { box: [0, 1.75, 0.75], centre: 0.05, angle: 78 },
    frames: held({ ...WALLCALF, hips: [-0.08, 0.835, 0], tilt: 8 }, WALLCALF, { title: 'Hands on a wall', cue: 'One foot back, toes straight ahead.' }, { title: 'Heel into the floor', cue: 'Back knee straight, lean in.' }), why: 'Helps your ankles, and with them your squat.',
  },
  butterfly: {
    name: 'Butterfly', muscles: { adductors: 1 }, view: { box: [0, 1.2, 0.7], centre: 0.1, angle: 24 },
    frames: (() => { const legs = { R: { x: 0.33, y: 0.01, z: 0.045, yaw: -60, point: 10, knee: [0.1, 0.3, 1] }, L: { x: 0.33, y: 0.01, z: -0.045, yaw: 60, point: 10, knee: [0.1, 0.3, -1] } }, hands = both({ at: [0.4, 0.13, 0.06], elbow: [-0.2, -0.4, 1] }); return held({ hips: [0, 0.11, 0], tilt: 6, feet: legs, hands }, { hips: [0, 0.11, 0], tilt: 26, bend: 8, feet: legs, hands }, { title: 'Soles together', cue: 'Sit tall, hold your feet.' }, { title: 'Lean from the hips', cue: 'Let the knees sink. Never push them.' }); })(), why: 'For the inner thighs after squats and lunges.',
  },
  'supine-twist': {
    name: 'Lying twist', sides: 2, muscles: { obliques: 0.9, lowerback: 0.7, glutes: 0.5 }, view: { box: low, centre: 0, angle: 48 },
    frames: (() => {
      // On the back, yaw and roll turn around the same line. With both at 90 degrees `tilt` alone rolls the hips, and `twist` turns the chest back up.
      const roll = 56, lying = { ...SUPINE, yaw: -90, roll: 90, hands: both({ chest: [-0.04, 0.03, 0.795], flat: true, elbow: [1, 0, 0] }) };
      return held(lying, { ...lying, hips: [0, 0.13, 0], tilt: roll - 90, twist: roll, look: 40, feet: { R: { x: 0.38, y: 0.01, z: 0.42, yaw: -60, point: 20, step: 0.05, knee: [-0.3, 0, 1] }, L: { x: 0.36, y: 0.13, z: 0.36, yaw: -60, point: 20, step: 0.05, knee: [-0.3, 0.1, 1] } } },
        { title: 'Arms wide', cue: 'On your back, knees bent.' }, { title: 'Knees to one side', cue: 'Let both knees fall to the named side. Shoulders stay heavy, look the other way.' });
    })(), why: 'Lets the back unwind.',
  },
  'wrist-stretch': {
    name: 'Forearm stretch', sides: 2, muscles: { forearms: 1 }, view: { box: [0.5, 1.75, 0.45], angle: 40 },
    frames: held(change(STAND, { hands: { R: { el: 84, ab: 0, ext: 0.97, flat: true }, L: SIDE } }), change(STAND, { hands: { R: { el: 84, ab: -4, ext: 0.9, flat: true, fingers: [0.3, -1, 0] }, L: { chest: [0.45, -0.1, -0.1], elbow: [0, -1, 0.3] } } }), { title: 'Arm out, palm up', cue: 'Elbow straight.' }, { title: 'Draw the fingers back', cue: 'Gently. Then the same with the palm down.' }), why: 'Your grip did more than you noticed.',
  },
  'box-breathing': {
    name: 'Box breathing', muscles: {}, view: { box: low, centre: 0, angle: 62 }, unit: 'seconds', reps: [48, 96], pace: 1, // the counts are real seconds
    // The voice, the screen and the figure all follow these. `frame` is the one to look at meanwhile, `full` how much air there is at the end.
    phases: [{ say: 'In', seconds: 4, frame: 1, full: 1 }, { say: 'Hold', seconds: 4, frame: 1, full: 1 }, { say: 'Out', seconds: 4, frame: 2, full: 0 }, { say: 'Hold', seconds: 4, frame: 2, full: 0 }],
    frames: (() => {
      const belly = (y, bend) => change(SUPINE, { bend, hands: Object.fromEntries([['R', -0.2, 0], ['L', -0.36, 0.01]].map(([s, x, up]) => [s, { at: [x, y + up, s === 'R' ? 0.06 : -0.06], flat: true, fingers: [0, 0, -1], elbow: [0, 0, 1] }])) });
      return [f(belly(0.205, 0), 0), f(belly(0.235, -3), 4, { hold: 4, title: 'In for four, hold for four', cue: 'Through your nose, belly rises first.' }), f(belly(0.205, 0), 4, { hold: 4, title: 'Out for four, hold for four', cue: 'Let your shoulders sink into the floor.' })];
    })(),
    say: ['In', 'Hold', 'Out', 'Hold'], why: 'Tells your body that the work is done.',
  },
};

const all = (list, kind, more = {}) => Object.fromEntries(Object.entries(list).map(([id, m]) => [id, { kind, pattern: kind, tier: 1, strain: 0.1, ...more, ...m }]));
export const WARMUPS = all(warm, 'warmup');
export const STRETCHES = all(stretch, 'stretch', { unit: 'seconds', reps: [30, 45], strain: 0, say: ['Breathe slowly', 'No forcing'] });
