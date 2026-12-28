// Workout formats. `pick` chooses the movements, `make` turns them into steps for the player.
// Rests that people can change come from `c.rest(kind, seconds)`: a list with the rest they chose, or else with these seconds, and an empty one for no rest.
// `rests` says in words when a rest comes, where the usual words don't fit. `clock` explains why a format has no rests to change. `keep` names the rests that make the format: the usual rest from the settings leaves them alone.
// A step: { do: 'work', move, side, reps | seconds, window?, card?, note? } or { do: 'rest', seconds }.
import { MOVES } from '../data/moves.js';
import { duration } from '../figure/solve.js';
import { shifting } from './turns.js';

/** Seconds for one repetition, from the demonstration. */
export const pace = m => duration(m.frames) / m.beats;
/** Seconds a step takes, about. */
export const time = s => (s.do === 'rest' ? s.seconds : s.window ?? s.seconds ?? s.reps * pace(MOVES[s.move]) + 5);
export const worked = steps => steps.reduce((sum, s) => sum + time(s), 0);
/** The same with the time to change sides and to get down or up. */
export const total = steps => worked(steps) + shifting(steps);
/** Repetitions and share of a full set in one work step. Two sides make one set. In a set on time they are `counted` by the camera, or a guess. */
export const measure = (s, spent = s.seconds) => {
  const m = MOVES[s.move], timed = s.seconds != null;
  const reps = m.unit === 'seconds' ? 0 : timed ? s.counted ?? Math.round(spent / pace(m)) : s.reps;
  const part = timed ? spent / 35 : reps / m.reps[0];
  return { reps, seconds: timed ? spent : 0, sets: Math.min(8, Math.max(0.2, timed ? part : Math.min(1.4, part))) / m.sides };
};

/** The rests people can change. Exercise: before a different one. Set: before the same one again. Round: after going through all of them. */
export const RESTS = {
  exercise: { name: 'Between exercises', line: 'Before a different exercise' },
  set: { name: 'Between sets', line: 'Before the same exercise again' },
  round: { name: 'Between rounds', line: 'After going through all exercises' },
};
/** Puts a pause between lists of steps. */
const between = (lists, pause) => lists.flatMap((steps, i) => (i ? [...pause, ...steps] : steps));
/** Work on one movement: both sides one after the other, weaker (left) side first. */
const work = (m, amount, more = {}) => (m.sides === 2 ? ['L', 'R'] : [null]).map(side => ({ do: 'work', move: m.id, side, ...(m.unit === 'seconds' ? { seconds: amount } : { reps: amount }), ...more }));
/** The same, but for a fixed time that both sides share. */
const timed = (m, seconds, more = {}) => (m.sides === 2 ? ['L', 'R'] : [null]).map(side => ({ do: 'work', move: m.id, side, seconds: seconds / m.sides, ...more }));
/** Repeats rounds until the time is used, between `min` and `max`. */
const fill = (seconds, min, max, round, paired = false) => {
  const out = [];
  for (let i = 0; i < max; i++) {
    const next = round(i), used = total(out.flat());
    if (i >= min && (!paired || i % 2 === 0) && used + total(next) * 0.6 > seconds) break;
    out.push(next);
  }
  if (out.length && out.at(-1).at(-1)?.do === 'rest') out[out.length - 1] = out.at(-1).slice(0, -1);
  return out.flatMap((steps, i) => steps.map(s => ({ ...s, round: i + 1, rounds: out.length })));
};
const LOWER = ['hinge', 'squat'], UPPER = ['push', 'pull'], TRUNK = ['core', 'carry'];
const both = m => m.sides === 1, brisk = m => pace(m) <= 3.2 && m.unit === 'reps', calm = m => !m.power;
const quick = m => m.pattern !== 'skill' && pace(m) < 5;

export const FORMATS = {
  pairs: {
    name: 'Strength pairs', family: 'strength', min: 15, icon: 'II', line: 'Two exercises back to back, then rest. Good reps, never grinding.',
    about: 'While one half of your body works, the other rests. That saves time and keeps each set strong.',
    names: ['Heavy Weather', 'Two by Two', 'The Pairing', 'Iron Handshake', 'Strong Suit', 'Solid Ground'],
    pick: c => [c.one(UPPER, calm), c.one(LOWER, calm), c.one(UPPER, calm), c.one(c.long ? LOWER : [...LOWER, ...TRUNK], calm), ...(c.long ? [c.one(TRUNK)] : [])],
    make: (c, m) => {
      const groups = m.length > 4 ? [m.slice(0, 2), m.slice(2, 5)] : [m.slice(0, 2), m.slice(2)];
      return groups.filter(g => g.length).map((g, i) => ({ name: `Pair ${'AB'[i]}`.replace('Pair B', g.length > 2 ? 'Trio B' : 'Pair B'), steps: fill(c.seconds / groups.length, 2, 5, () => [...between(g.map(x => work(x, c.amount(x))), c.rest('exercise', 15)), ...c.rest('round', c.tier > 2 ? 60 : 50)]).concat(i < groups.length - 1 && c.wish('exercise') ? c.rest('exercise', 15) : []) }));
    },
  },
  ladder: {
    name: 'Ladders', family: 'strength', min: 12, icon: '1·2·3', line: 'One rep, then two, then three. Climb, rest, climb again.',
    about: 'The easy first rungs let you collect many clean reps without ever going close to failure.',
    names: ['Rung by Rung', 'Up and Up', 'Stairway', 'The Climb', 'Step Ladder'],
    pick: c => [c.one(UPPER, calm), c.one(LOWER, calm), ...(c.seconds > 1100 ? [c.one(UPPER, calm)] : [])],
    make: (c, m) => [{ name: 'Ladders', steps: fill(c.seconds, 1, 6, () => [...[1, 2, 3, ...(c.tier > 1 ? [4] : []), ...(c.tier > 2 ? [5] : [])].flatMap(n => [...(n > 1 ? c.rest('set', n < 4 ? 12 : 25) : []), ...between(m.map(x => (x.unit === 'seconds' ? work(x, 15) : work(x, n * (x.reps[1] >= 14 ? 2 : 1), { note: `Rung ${n}` }))), c.rest('exercise', 0))]), ...c.rest('round', 70)]) }],
    rests: { set: 'Before the next rung' },
  },
  emom: {
    clock: 'What is left of each minute is your rest, so there is nothing to set.',
    name: 'Every minute', family: 'steady', min: 10, icon: '60', line: 'A new set starts every minute. Work faster, rest longer.',
    about: 'The clock sets the pace. Keep the set under 40 seconds, and the rest of the minute is yours.',
    names: ['On the Minute', 'Clockwork', 'Minute Made', 'Top of the Clock', 'Metronome'],
    pick: c => [c.one(['hinge'], quick), c.one(UPPER, quick), c.one(['squat'], quick), ...(c.seconds > 700 ? [c.one([...TRUNK, ...UPPER], quick)] : [])],
    make: (c, m) => {
      const rounds = Math.max(2, Math.round(c.seconds / 60 / m.length)), even = m.some(x => x.sides === 2) ? rounds + (rounds % 2) : rounds;
      return [{ name: 'Every minute', steps: Array.from({ length: even }, (_, i) => m.map(x => ({ do: 'work', move: x.id, side: x.sides === 2 ? (i % 2 ? 'R' : 'L') : null, ...(x.unit === 'seconds' ? { seconds: 30 } : { reps: Math.max(2, Math.min(c.amount(x), Math.floor(38 / pace(x)))) }), window: 60, round: i + 1, rounds: even }))).flat() }];
    },
  },
  intervals: {
    name: 'Intervals', family: 'engine', min: 10, icon: '40/20', line: 'Work against the clock, breathe, next station.',
    about: 'Move well at a pace you can repeat in the last round. Quality first, then speed.',
    names: ['Round and Round', 'Pressure Cooker', 'Six Stations', 'Heart of Iron', 'Carousel'],
    pick: c => [c.one(['hinge'], brisk), c.one(UPPER, quick), c.one(['squat'], quick), c.one(TRUNK, quick), ...(c.seconds > 420 ? [c.one(['hinge', 'squat'], brisk)] : []), ...(c.long ? [c.one([...UPPER, ...TRUNK], quick)] : [])],
    make: (c, m) => {
      const [on, off] = c.tier === 1 ? [30, 30] : c.rng.pick([[40, 20], [30, 15], [40, 25]]);
      const pause = c.rest('exercise', off);
      return [{ name: `${on} seconds on, ${pause[0]?.seconds ?? 0} off`, steps: fill(c.seconds, 2, 6, () => [...between(m.map(x => timed(x, on)), pause), ...c.rest('round', 60)]) }];
    },
  },
  tabata: {
    name: '20 on, 10 off', family: 'engine', min: 13, max: 30, icon: '20/10', tier: 2, line: 'Eight short sprints per exercise. Brief and spicy.',
    about: 'Twenty seconds of brisk work, ten of rest, eight times. Choose a pace that survives round eight.',
    names: ['Short Fuse', 'Four Minute Fire', 'Flash Point', 'Quick Burn'],
    pick: c => { const n = Math.max(1, Math.min(4, Math.round(c.seconds / 290))); return [['hinge'], ['squat', 'core'], UPPER, ['hinge', 'core']].slice(0, Math.max(2, n)).map(p => c.one(p, x => both(x) && quick(x)) ?? c.one(LOWER, both)); },
    fit: c => c.open.length >= 2,
    rests: { set: 'Between the sprints' }, keep: ['set'],
    make: (c, m) => {
      const n = Math.max(2, Math.min(m.length, Math.round(c.seconds / 290))), pause = c.rest('set', 10);
      const eight = pick => Array.from({ length: 8 }, (_, i) => [...(i ? pause.map(s => ({ ...s, round: i, rounds: 8 })) : []), ...timed(pick(i), 20).map(s => ({ ...s, round: i + 1, rounds: 8 }))]).flat();
      return c.seconds < 420 ? [{ name: `20 on, ${pause[0]?.seconds ?? 0} off`, steps: eight(i => m[i % 2]) }]
        : m.slice(0, n).map((x, k) => ({ name: x.name, steps: [...eight(() => x), ...(k < n - 1 ? c.rest('exercise', 60) : [])] }));
    },
  },
  density: {
    clock: 'You rest whenever you need to while the clock runs, so there is nothing to set.',
    name: 'As many rounds as possible', family: 'engine', min: 8, icon: '∞', line: 'One circle, one clock. How many rounds do you get?',
    about: 'Rest when you need to, not when you want to. Your rounds are saved, so you can beat them later.',
    names: ['Lap Counter', 'Against the Clock', 'Full Circle', 'Tick Tock', 'One More Round'],
    pick: c => [c.one(LOWER, quick), c.one(UPPER, quick), c.one(['hinge', 'squat'], quick), ...(c.seconds > 800 ? [c.one(TRUNK, x => quick(x) && x.unit === 'reps')] : [])],
    make: (c, m) => [{ name: 'As many rounds as possible', cap: Math.round(Math.min(c.seconds, 1200) / 60) * 60, steps: Array.from({ length: 30 }, (_, i) => m.flatMap(x => work(x, x.unit === 'seconds' ? 20 : Math.max(3, Math.round(c.amount(x) * 0.65))).map(s => ({ ...s, round: i + 1 })))).flat() }],
  },
  complex: {
    name: 'Complex', family: 'strength', min: 12, max: 30, icon: '→', line: 'Several exercises in a row. The bell never touches the floor.',
    about: 'Each exercise flows into the next. The weakest one decides the reps, so leave some in the tank.',
    names: ['No Touchdown', 'The Chain', 'Unbroken', 'Daisy Chain', 'Hot Potato'],
    fit: c => ['deadlift', 'two-hand-row', 'goblet-squat'].every(c.has) || (c.has('clean') && c.has('rack-squat') && (c.has('press') || c.has('row'))),
    pick: c => {
      if (c.has('clean') && c.has('rack-squat') && (c.has('press') || c.has('row'))) return [c.rng.next() < 0.5 && c.has('one-hand-swing') ? 'one-hand-swing' : 'row', 'clean', c.has('press') ? c.rng.pick(['press', ...(c.has('push-press') ? ['push-press'] : [])]) : 'rack-carry', 'rack-squat', ...(c.rng.next() < 0.4 && c.has('high-pull') ? ['high-pull'] : [])].filter(c.has).map(id => MOVES[id]);
      return [c.has('swing') ? 'swing' : 'deadlift', 'two-hand-row', 'goblet-squat', c.has('halo') ? 'halo' : 'curl'].filter(c.has).map(id => MOVES[id]);
    },
    make: (c, m) => {
      const n = c.tier > 2 ? 5 : 4, sided = m.some(x => x.sides === 2), one = (x, side) => ({ do: 'work', move: x.id, side, ...(x.unit === 'seconds' ? { seconds: 20 } : { reps: x.reps[1] >= 14 ? n + 3 : n }), flow: true });
      return [{ name: 'Complex', steps: fill(c.seconds, 2, 8, () => (sided ? ['L', 'R'] : [null]).flatMap(side => [...m.map(x => one(x, x.sides === 2 ? side : null)), ...(side === 'L' ? c.rest('set', 30) : c.rest('round', 70))])) }];
    },
    rests: { set: 'Before the other hand' },
  },
  countdown: {
    name: 'Countdown', family: 'engine', min: 10, max: 25, icon: '10→1', line: 'Ten reps of each, then nine, then eight. It gets better.',
    about: 'The hardest sets come first, when you are fresh. Every round is shorter than the last.',
    names: ['Ten to One', 'Lift Off', 'Downhill', 'T Minus Ten', 'The Slide'],
    pick: c => [c.one(['hinge'], x => both(x) && quick(x)) ?? c.one(LOWER, both), c.one(['squat', 'push'], x => both(x) && quick(x)) ?? c.one(['pull'], both), ...(c.seconds > 900 ? [c.one(['pull', 'core'], x => both(x) && quick(x) && x.unit === 'reps')] : [])],
    make: (c, m) => { const each = m.reduce((s, x) => s + pace(x), 0), turns = shifting([...between(m.map(x => work(x, 1)), [{ do: 'rest', seconds: c.wish('exercise') ?? 0 }]), { do: 'rest', seconds: c.wish('round') ?? 12 }, ...work(m[0], 1)]), top = [10, 9, 8, 7, 6, 5].find(n => (n * (n + 1)) / 2 * each + n * (5 * m.length + (c.wish('exercise') ?? 0) * (m.length - 1) + (c.wish('round') ?? 12) + turns) < c.seconds * 1.15) ?? 5;
      return [{ name: 'Countdown', steps: Array.from({ length: top }, (_, i) => [...between(m.map(x => work(x, top - i)), c.rest('exercise', 0)), ...(i < top - 1 ? c.rest('round', top - i > 5 ? 20 : 12) : [])].map(s => ({ ...s, round: i + 1, rounds: top }))).flat() }]; },
  },
  cards: {
    name: 'Deck of cards', family: 'play', min: 8, icon: '♠♥', line: 'Every suit is an exercise, every card the number of reps.',
    about: 'Shuffled fresh every time. Draw, do the reps, draw again. Aces are wild: eleven.',
    names: ['House Rules', 'Full Deck', 'Dealer’s Choice', 'Lucky Draw', 'All In'],
    pick: c => [c.one(['hinge'], brisk), c.one(['push'], quick) ?? c.one(['core'], quick), c.one(['squat'], quick), c.one(['pull', 'core'], x => quick(x) && x.unit === 'reps')],
    make: (c, m) => {
      const deck = c.rng.shuffle('♠♥♦♣'.split('').flatMap((suit, i) => [2, 3, 4, 5, 6, 7, 8, 9, 10, 'J', 'Q', 'K', 'A'].map(face => ({ suit, face, i }))));
      const steps = []; let drawn = 0;
      for (const { suit, face, i } of deck) {
        const n = face === 'A' ? 11 : typeof face === 'string' ? 10 : face, x = m[i % m.length], reps = x.sides === 2 ? Math.ceil(n / 2) : n;
        const next = [...(drawn % 6 ? c.rest('exercise', 0) : []), ...work(x, reps, { card: { suit, face } })];
        if (total(steps) + total(next) > c.seconds && drawn > 7) break;
        drawn++; steps.push(...next.map(s => ({ ...s, round: drawn }))); if (drawn % 6 === 0) steps.push(...c.rest('round', 40).map(s => ({ ...s, round: drawn })));
      }
      if (steps.at(-1).do === 'rest') steps.pop();
      return [{ name: 'Deck of cards', steps: steps.map(s => ({ ...s, rounds: drawn })) }];
    },
    rests: { exercise: 'Before the next card', round: 'After every six cards' },
  },
  classic: {
    name: 'Swings and get-ups', family: 'steady', min: 12, max: 30, icon: '10×10', line: 'Two exercises that cover everything. A quiet classic.',
    about: 'Pavel Tsatsouline made this pairing popular: crisp sets of swings, then slow get-ups. Nothing to add.',
    names: ['The Minimalist', 'Less Is More', 'Old Faithful', 'The Classic'],
    fit: c => c.has('swing') && (c.has('get-up') || c.has('half-get-up')),
    pick: c => [MOVES[c.has('one-hand-swing') && c.tier > 2 ? 'one-hand-swing' : 'swing'], MOVES[c.has('get-up') ? 'get-up' : 'half-get-up']],
    make: (c, m) => [
      { name: 'Swings', steps: fill(c.seconds * 0.45, 4, 10, i => [
        { do: 'work', move: m[0].id, side: m[0].sides === 2 ? (i % 2 ? 'R' : 'L') : null, reps: 10 }, ...c.rest('set', 35),
      ], m[0].sides === 2).concat(c.rest('exercise', 0)) },
      { name: m[1].name, steps: fill(c.seconds * 0.55, 2, 5, () => [...work(m[1], m[1].reps[0]), ...c.rest('set', 25)]) },
    ],
  },
  snack: {
    name: 'Snack', family: 'short', min: 5, max: 12, icon: '5′', line: 'Two exercises, a few minutes, done before the kettle boils.',
    about: 'Small doses add up. Short bouts spread over the week still build strength, above all when you are starting out.',
    names: ['Coffee Break', 'Pocket Rocket', 'Quick Bite', 'Kettle’s On', 'Espresso'],
    pick: c => [c.one(LOWER, quick), c.one([...UPPER, ...TRUNK], quick)],
    make: (c, m) => [{ name: 'Alternate', steps: fill(c.seconds, 2, 5, () => [...between(m.map(x => work(x, c.amount(x))), c.rest('exercise', 0)), ...c.rest('round', 25)]) }],
  },
  recover: {
    name: 'Easy day', family: 'recover', min: 5, icon: '~', line: 'Loose joints, long muscles, slow breath. Counts for your week.',
    about: 'Gentle movement for days when your muscles are still busy. It will not speed up recovery by magic, but it feels good and keeps the habit.',
    names: ['Oil the Hinges', 'Low Tide', 'Loosen Up', 'Slow Sunday', 'Soft Reset'],
    pick: c => [...c.drills(['hinge', 'squat', 'push', 'core'], c.seconds > 700 ? 6 : 4), ...['halo', 'slingshot', 'suitcase-carry'].filter(c.has).slice(0, c.seconds > 500 ? 2 : 1).map(id => MOVES[id]), ...c.stretches(c.seconds > 700 ? 6 : 3)],
    make: (c, m) => [{ name: 'Flow', steps: m.flatMap(x => timed(x, x.sides === 2 ? 60 : 40)) }],
  },
};

/** Fixed challenges, always the same, to see how far you have come. */
export const TESTS = {
  'swing-5': { name: 'Swings in 5 minutes', move: 'swing', seconds: 300, unit: 'swings', line: 'Rest whenever you like. Stop when the snap is gone.' },
  'goblet-2': { name: 'Goblet squats in 2 minutes', move: 'goblet-squat', seconds: 120, unit: 'squats', line: 'Full depth, heels down, or it does not count.' },
  'snatch-5': { name: 'Snatches in 5 minutes', move: 'snatch', seconds: 300, unit: 'snatches', line: 'Switch hands as often as you want. The famous one.' },
  'getup-10': { name: 'Get-ups in 10 minutes', move: 'get-up', seconds: 600, unit: 'get-ups', line: 'Alternate sides. Slow is smooth.' },
  'pushup-2': { name: 'Uneven push-ups in 2 minutes', move: 'bell-push-up', seconds: 120, unit: 'push-ups', line: 'Swap the hand on the bell halfway.' },
};
