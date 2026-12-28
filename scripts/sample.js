// A made-up household for pictures and checks.
import { build } from '../src/engine/generator.js';
import { tally } from '../src/engine/generator.js';
export const ID = '11111111-1111-4111-8111-111111111111', SID = '33333333-3333-4333-8333-333333333333';
/** Opens the app as Robin. There are two people, so without the second line it would ask who is training. */
export const AS_ROBIN = `localStorage.setItem('onebell.me', '"${ID}"'); if (!localStorage.getItem('onebell.device')) localStorage.setItem('onebell.device', '{"ask":false}');`;
export const people = () => [[ID, { name: 'Robin', level: 'some', goal: 'balance', bells: [12, 16, 20], bell: 16, minutes: 20, days: 3, avoid: [], knows: [], hidden: [], liked: ['swing'], skin: 'one', unit: 'kg', created: Date.now() - 80 * 864e5 }],
  ['22222222-2222-4222-8222-222222222222', { name: 'Kim', level: 'new', goal: 'fitness', bells: [8], bell: 8, minutes: 15, days: 2, avoid: ['knee'], knows: [], hidden: [], liked: [], skin: 'one', unit: 'kg', created: Date.now() - 60 * 864e5 }]];
export function history(now = Date.now()) {
  const me = people()[0][1], out = [], list = [], formats = ['pairs', 'intervals', 'ladder', 'emom', 'cards', 'density', 'recover', 'test:swing-5', 'countdown', 'complex'];
  for (let d = 74, n = 0; d >= 1; d -= [2, 3, 2, 2, 4][n % 5], n++) {
    const ended = now - d * 864e5 - (n % 3) * 36e5, format = formats[n % formats.length], w = build(me, list, { format, minutes: [20, 15, 20, 30][n % 4], seed: `s${n}`, now: ended });
    const s = { ended, seconds: w.seconds, bell: 16, format, title: w.title, feel: ['good', 'good', 'easy', 'hard'][n % 4], warmed: true, stretched: n % 3 > 0, seed: `s${n}`, minutes: w.minutes, picks: w.picks, ...(format.startsWith('test:') && { score: 88 + n * 2 }), ...(format === 'density' && { score: 5.4 }), items: tally(w.blocks.flatMap(b => b.steps.slice(0, b.cap ? 24 : undefined))) };
    list.push({ ...s }); out.push([`44444444-4444-4444-8444-${String(n).padStart(12, '0')}`, s]);
  }
  return out;
}
