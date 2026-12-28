import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLAIMS, SOURCES } from '../src/data/evidence.js';
import { MOVES } from '../src/data/moves.js';
import { WEIGHTS, amount, clock, formatName, heavy, movesOf, nearest, pause, plan, routeOf, sizes, weight } from '../src/app/text.js';
import { watches } from '../src/eye/coach.js';
import { codeOf } from '../src/app/theme.js';
import { FORMATS } from '../src/engine/formats.js';
import { build } from '../src/engine/generator.js';

describe('words', () => {
  for (const format of [...Object.keys(FORMATS), 'test:goblet-2']) it(`describes ${format}`, () => {
    for (let seed = 0; seed < 25; seed++) for (const b of build({ level: 'expert', goal: 'balance', bell: 16 }, [], { format, minutes: 20, seed: `t${seed}` }).blocks) for (const id of movesOf(b)) {
      const text = plan(b, id); expect(text).toMatch(/^[\d♠♥♦♣]/); expect(text).not.toMatch(/undefined|NaN|\.\d{2}/); expect(text.length).toBeLessThan(40);
    }
  });
  it('has the brand colour in the files that cannot read the style sheet', () => {
    const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), [, accent] = read('src/app/style.css').match(/--accent: (#\w{6});/), app = JSON.parse(read('public/app.webmanifest'));
    expect(app.theme_color).toBe(accent); expect(app.background_color).toBe(accent); expect(read('index.html')).toContain(`name="theme-color" content="${accent}"`); expect(read('public/icon.svg')).toContain(`fill="${accent}"`);
  });
  it('writes numbers people know', () => {
    expect(weight(16, 'lb')).toBe('35 lb'); expect(weight(24, 'kg')).toBe('24 kg'); expect(weight(24)).toBe('53 lb'); expect(clock(61)).toBe('1:01'); expect([0, 45, 60, 90, 300].map(pause)).toEqual(['No rest', '45 s', '1 min', '1 min 30 s', '5 min']); expect(clock(59.99)).toBe('1:00'); expect(heavy(12345, 'kg')).toBe('12.3 t'); expect(amount({ reps: 1 })).toBe('1 rep'); expect(codeOf(18)).toBe(codeOf(16)); expect(codeOf(48)).toBe(codeOf(32));
  });
  it('offers 10 to 50 lb in steps of 5, and keeps the bells someone owns', () => {
    const names = (unit, owned) => sizes(unit, owned).map(kg => weight(kg, unit)), all = [10, 15, 20, 25, 30, 35, 40, 45, 50].map(n => `${n} lb`);
    expect(names('lb', [])).toEqual(all);
    expect(sizes('lb', [16])).toContain(16); expect(names('lb', [16])).toEqual(all); // 16 kg is the 35 lb bell
    expect(names('lb', [12, 32])).toEqual(['10 lb', '15 lb', '20 lb', '25 lb', '26 lb', '30 lb', '35 lb', '40 lb', '45 lb', '50 lb', '71 lb']);
    expect(sizes('kg', [16])).toEqual(WEIGHTS.kg); expect(weight(nearest(WEIGHTS.lb, 16))).toBe('35 lb');
  });
});
it('has a source for every claim and every mention', () => {
  for (const id of [...CLAIMS.flatMap(g => g.items.flatMap(i => i.from)), ...Object.values(MOVES).flatMap(m => m.cite ?? [])]) expect(SOURCES[id], id).toBeTruthy();
});
it('handles prototype keys safely in lookups', () => {
  for (const key of ['constructor', 'toString', 'valueOf', '__proto__', 'unknown-move']) {
    expect(formatName(key)).toBe('Workout');
    expect(watches(key)).toBe(false);
  }
});
it('decodes malformed hash routes without throwing', () => {
  expect(routeOf('#/moves/%E0%A4%A')).toEqual(['moves', '%E0%A4%A']);
  expect(routeOf('#/moves/goblet%20squat')).toEqual(['moves', 'goblet squat']);
});
