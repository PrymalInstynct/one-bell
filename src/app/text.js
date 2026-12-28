// Numbers and plans in words.
import { MOVES } from '../data/moves.js';
import { FORMATS, TESTS } from '../engine/formats.js';

const LB = 2.20462;
export const UNITS = [{ id: 'lb', name: 'Pounds' }, { id: 'kg', name: 'Kilograms' }];
/** The bells to choose from, in kilograms like every stored weight: 10 to 50 lb in steps of 5, or the usual kilogram sizes. */
export const WEIGHTS = { lb: Array.from({ length: 9 }, (_, i) => Math.round(((10 + 5 * i) / LB) * 1000) / 1000), kg: [4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48] };
export const nearest = (list, kg) => list.reduce((a, b) => (Math.abs(b - kg) < Math.abs(a - kg) ? b : a));
/** The same choice with the bells someone owns: those keep their exact weight, and stay visible when the list lacks them. */
export const sizes = (unit, owned) => { const names = owned.map(kg => weight(kg, unit)); return [...WEIGHTS[unit].filter(kg => !names.includes(weight(kg, unit))), ...owned].sort((a, b) => a - b); };
export const weight = (kg, unit = 'lb') => (unit === 'lb' ? `${Math.round(kg * LB)} lb` : `${Math.round(kg * 10) / 10} kg`);
export const heavy = (kg, unit = 'lb') => { const n = unit === 'lb' ? kg * LB : kg; return unit === 'kg' && n >= 10000 ? `${(n / 1000).toFixed(1)} t` : `${Math.round(n).toLocaleString('en-US')} ${unit}`; };
export const clock = s => { const n = Math.max(0, Math.ceil(s - 0.02)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
/** A rest in words. */
export const pause = s => (s === 0 ? 'No rest' : s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`);
export const minutes = s => `${Math.max(1, Math.round(s / 60))} min`;
export const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
/** Lets big titles shrink until their longest word fits. */
export const fit = title => ({ '--len': Math.max(5, ...title.split(/[\s-]/).map(w => w.length)) });
export const formatName = id => (Object.hasOwn(FORMATS, id) ? FORMATS[id].name : Object.hasOwn(TESTS, id.replace('test:', '')) ? TESTS[id.replace('test:', '')].name : 'Workout');
const decode = s => { try { return decodeURIComponent(s); } catch { return s; } };
export const routeOf = hash => hash.replace(/^#\/?/, '').split('/').map(decode);
export const day = t => new Date(t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
export const sideName = (side, move) => (!side ? '' : `${side === 'L' ? 'Left' : 'Right'} ${['squat', 'stretch', 'warmup'].includes(move?.pattern) || move?.id === 'single-leg-deadlift' || move?.id === 'kickstand-deadlift' ? 'side' : 'hand'}`);
export const amount = s => (s.count ? `As many ${s.count} as you can` : s.reps ? count(s.reps, 'rep') : `${Math.round(s.seconds)} seconds`);

/** What a block asks for one movement, like "4 × 8 each side". */
export function plan(block, id) {
  const m = MOVES[id], steps = block.steps.filter(s => s.do === 'work' && s.move === id), first = steps.filter(s => s.side !== 'R'), each = m.sides === 2 ? ' each side' : '';
  const own = first.length ? first : steps, sizes = own.map(s => s.reps ?? s.seconds), unit = own[0].reps ? '' : ' s';
  if (block.test) return `${Math.round(own[0].seconds / 60)} minutes`;
  if (own[0].card) return `${own[0].card.suit} cards${each}`;
  if (block.cap) return `${sizes[0]}${unit || ' reps'}${each}, every round`;
  if (sizes.every(n => n === sizes[0])) return own.length > 1 ? `${own.length} × ${Math.round(sizes[0])}${unit}${each}` : `${Math.round(sizes[0])}${unit || (sizes[0] === 1 ? ' rep' : ' reps')}${each}`;
  const shown = [...new Set(sizes)];
  return `${shown.length > 6 ? `${shown[0]} to ${shown.at(-1)}` : shown.join('-')}${each}`;
}
export const movesOf = block => [...new Set(block.steps.filter(s => s.do === 'work').map(s => s.move))];
