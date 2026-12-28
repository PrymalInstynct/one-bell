import { describe, expect, it } from 'vitest';
import { bonus, chain, chains, kept, news } from '../src/engine/chain.js';
import { startOfWeek } from '../src/engine/days.js';
import { SKINS, badges, gains, level, like, quests, records, streak, tonnage, weekly, xp, xpFor, xpOf } from '../src/engine/progress.js';

const MON = startOfWeek(new Date(2026, 5, 17).getTime()), H = 3600e3;
/** A session in week `w` (0 = first), on day `d` (0 = Monday), at 18:00. */
const on = (w, d, more = {}) => ({ id: `${w}-${d}`, ended: new Date(new Date(startOfWeek(MON, w)).setHours(18)).getTime() + d * 24 * H, seconds: 1200, bell: 16, feel: 'good', format: 'pairs', items: [{ move: 'deadlift', sets: 3, reps: 30, seconds: 0 }], ...more });
const week = (w, n = 3) => Array.from({ length: n }, (_, i) => on(w, i * 2));
const at = (w, d) => on(w, d).ended + H;

describe('weekly streak', () => {
  it('is not hurt by rest days or by the running week', () => {
    const s = [...week(0), ...week(1)];
    expect(streak(s, 3, at(2, 1))).toMatchObject({ weeks: 2, done: 0, left: 3 });
    expect(streak([...s, ...week(2)], 3, at(2, 6))).toMatchObject({ weeks: 3, done: 3, left: 0 });
  });
  it('ends after a missed week', () => { expect(streak([...week(0), ...week(1), on(2, 1)], 3, at(3, 0)).weeks).toBe(0); });
  it('earns a spare week that covers one miss', () => {
    const s = [0, 1, 2, 3].flatMap(w => week(w));
    expect(streak(s, 3, at(4, 0)).spare).toBe(1); expect(streak(s, 3, at(5, 0))).toMatchObject({ weeks: 4, spare: 0 }); expect(streak(s, 3, at(6, 0)).weeks).toBe(0);
  });
  it('counts days, not sessions', () => { expect(streak([on(0, 0), on(0, 0), on(0, 0)], 3, at(0, 3)).done).toBe(1); });
  it('works without any session', () => { expect(streak([], 3, at(0, 3))).toMatchObject({ weeks: 0, best: 0, done: 0, left: 3 }); });
});

describe('points, badges and records', () => {
  it('levels rise steadily', () => {
    expect(level(0).level).toBe(1);
    for (let n = 1; n < 40; n++) { expect(level(xpFor(n)).level).toBe(n); expect(level(xpFor(n + 1) - 1).level).toBe(n); }
  });
  it('gives points for time, warm-up and stretching', () => { expect(xpOf(on(0, 0, { warmed: true, stretched: true }))).toBeGreaterThan(xpOf(on(0, 0))); expect(xpOf(on(0, 0, { seconds: 600 }))).toBeGreaterThan(90); });
  it('knows a chain from a mistake', () => {
    expect(chain('')).toBe(0); expect(chain('ccc')).toBe(3); expect(chain('ccxcc')).toBe(2); expect(chain('ccch')).toBe(0); expect(chain('cc?cc')).toBe(4);
    expect(chains('ccxcccccchc')).toEqual([2, 6, 1]); expect(kept('ccxcccccchc')).toEqual([6]);
  });
  it('announces a chain in a rest only when it grew and is long enough', () => {
    expect(news('cc', 0)).toBe(0); expect(news('ccc', 0)).toBe(3); expect(news('ccccc', 5)).toBe(0); expect(news('cccccc', 5)).toBe(6); expect(news('ccccch', 0)).toBe(0); expect(news('ccccc??', 5)).toBe(0);
  });
  it('pays more the longer a chain gets, up to a limit', () => {
    expect([4, 5, 9, 10, 15, 20, 25, 30].map(n => bonus([n]))).toEqual([0, 2, 2, 6, 12, 20, 30, 40]); expect(bonus([5, 10])).toBe(8); expect(bonus([5000, 5])).toBe(100); expect(bonus()).toBe(0);
    // Exactly what the player showed, however the workout felt.
    for (const feel of ['easy', 'good', 'hard']) expect(xpOf(on(0, 0, { feel, chains: [20] })) - xpOf(on(0, 0, { feel }))).toBe(20);
    const before = [on(0, 0)]; expect(gains(before, on(0, 2, { chains: [12] }), { days: 3 }).badges.map(b => b.id)).toContain('chain10'); expect(badges(before, 3, at(0, 3)).find(b => b.id === 'chain10').value).toBe(0);
  });
  it('deals three quests a day and checks them', () => {
    const q = quests([], at(0, 0)); expect(q.length).toBe(3); expect(q.some(x => x.done)).toBe(false);
    const big = on(0, 0, { stretched: true, warmed: true, seconds: 2400, items: ['deadlift', 'goblet-squat', 'floor-press', 'row', 'suitcase-carry'].map(move => ({ move, sets: 4, reps: 60 })) });
    expect(quests([big], at(0, 0)).every(x => x.done)).toBe(true);
  });
  it('reports what a workout brought', () => {
    const p = { days: 3 }, g = gains([], on(0, 0), p);
    expect(g.badges.map(b => b.id)).toContain('first'); expect(g.xp).toBeGreaterThan(100); expect(g.week).toBe(false);
    expect(gains([on(0, 0), on(0, 2)], on(0, 4), p).week).toBe(true);
    expect(xp([on(0, 0), on(0, 2)])).toBeGreaterThan(xp([on(0, 0)]));
  });
  it('counts only scored attempts toward the challenge badge', () => {
    const tries = [0, 1, 2].map(d => on(0, d, { format: 'test:swing-5', score: d ? 20 : undefined }));
    expect(badges(tries).find(b => b.id === 'tests')).toMatchObject({ value: 2, done: false });
  });
  it('keeps the best result of a challenge', () => {
    const t = (d, score) => on(0, d, { format: 'test:swing-5', score });
    expect(records([t(0, 90), t(1, 120), t(2, 100)])[0]).toMatchObject({ best: 120 }); expect(gains([t(0, 90)], t(1, 100), { days: 3 }).record).toBe(true); expect(gains([t(0, 90)], t(1, 80), { days: 3 }).record).toBe(false);
  });
  it('adds up weight and sets', () => { expect(tonnage(on(0, 0))).toBe(480); expect(weekly([on(0, 0)], at(0, 1)).glutes).toBe(3); expect(like(500)).toMatch(/piano/); expect(like(5)).toBe(null); });
  it('has reachable badges and skins', () => { expect(new Set(badges([], 3, at(0, 0)).map(b => b.id)).size).toBe(22); expect(SKINS[0].level).toBe(1); });
});
