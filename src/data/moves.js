// Every movement in one map: exercises, warm-up drills and stretches.
import { STRETCHES, WARMUPS } from './drills.js';
import { STRENGTH } from './strength.js';
import { VIDEOS } from './videos.js';

/** The frame that shows a movement best in a still picture, when it is not the second. */
const COVER = {
  deadlift: 0, 'suitcase-deadlift': 0, 'kickstand-deadlift': 0, swing: 2, 'one-hand-swing': 2, 'hand-to-hand-swing': 3, clean: 3, 'high-pull': 3, snatch: 3, press: 2, 'push-press': 2, 'half-kneeling-press': 2, thruster: 3,
  'suitcase-carry': 0, 'rack-carry': 0, 'overhead-carry': 0, 'goblet-march': 0, 'get-up': 3, 'half-get-up': 2, slingshot: 1, 'figure-eight': 0, 'plank-drag': 2, 'sit-up-press': 2, 'russian-twist': 0, inchworm: 9, 'childs-pose': 2, 'arm-circle': 0, 'worlds-greatest-stretch': 2, 'open-book': 2,
};
/** Done on the floor, lying, sitting or kneeling: it takes time to get down there, and up again. The figure knows, by how low the hips start. A deep squat is low too, but on your feet. */
const ONFEET = new Set(['prying-squat']);
const floor = (id, m) => m.frames[0].pose.hips[1] < 0.55 && !ONFEET.has(id);
const lift = Object.fromEntries(Object.entries(STRENGTH).map(([id, m]) => [id, { kind: 'lift', ...m }]));
export const MOVES = Object.fromEntries(Object.entries({ ...lift, ...WARMUPS, ...STRETCHES }).map(([id, m]) => [id, {
  id, sides: 1, beats: 1, unit: 'reps', cardio: 0, strain: 0.4, avoid: [], after: [], faults: [], say: [], view: {}, cover: COVER[id] ?? 1, floor: floor(id, m), ...m, video: VIDEOS[id],
}]));
export const list = kind => Object.values(MOVES).filter(m => m.kind === kind);
