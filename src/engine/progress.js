// Everything that motivates is worked out from the list of workouts. Nothing here is stored, so it can never disagree.
import { MOVES, list } from '../data/moves.js';
import { bonus } from './chain.js';
import { DAY, dayKey, daysBetween, startOfDay, startOfWeek } from './days.js';
import { FORMATS, TESTS } from './formats.js';
import { random } from './random.js';
import { MUSCLES } from './recovery.js';
import { practice } from './skills.js';

const sum = (l, f) => l.reduce((s, x) => s + f(x), 0);
export const minutesOf = s => s.seconds / 60;
export const repsOf = s => sum(s.items ?? [], i => i.reps ?? 0);
/** Kilograms moved: bell times repetitions, for movements that use the bell. */
export const tonnage = s => (s.bell ?? 0) * sum(s.items ?? [], i => (MOVES[i.move]?.kind === 'lift' ? i.reps ?? 0 : 0));
const SWINGS = ['swing', 'one-hand-swing', 'hand-to-hand-swing'];
export const swings = s => sum((s.items ?? []).filter(i => SWINGS.includes(i.move)), i => i.reps ?? 0);

// ---- Weeks and streak ----
/** Training days in each week, keyed by its Monday. */
const weeks = sessions => { const out = new Map(); for (const s of sessions) { const w = startOfWeek(s.ended); if (!out.has(w)) out.set(w, new Set()); out.get(w).add(dayKey(s.ended)); } return out; };
/**
 * The streak counts weeks, not days: a week counts when you trained as often as you planned, so rest days never hurt it.
 * Every four good weeks in a row earn a spare week (two at most), which covers one that did not work out.
 */
export function streak(sessions, goal = 3, now = Date.now()) {
  const byWeek = weeks(sessions), current = startOfWeek(now), done = byWeek.get(current)?.size ?? 0, first = Math.min(current, ...byWeek.keys());
  let count = 0, spare = 0, best = 0, run = 0; const saved = [];
  for (let w = first; w < current; w = startOfWeek(w, 1)) {
    if ((byWeek.get(w)?.size ?? 0) >= goal) { count++; run++; if (run % 4 === 0) spare = Math.min(2, spare + 1); }
    else if (count && spare) { spare--; saved.push(w); }
    else { count = 0; run = 0; spare = 0; }
    best = Math.max(best, count);
  }
  if (done >= goal) count++;
  return { weeks: count, best: Math.max(best, count), done, goal, spare, saved, left: Math.max(0, goal - done), days: 7 - Math.round((startOfDay(now) - current) / DAY) };
}

// ---- Quests ----
const QUESTS = [
  { id: 'move10', text: 'Move for 10 minutes', done: d => sum(d, minutesOf) >= 10 },
  { id: 'move20', text: 'Move for 20 minutes', done: d => sum(d, minutesOf) >= 20 },
  { id: 'carry', text: 'Carry the bell somewhere', done: d => has(d, m => m.pattern === 'carry') },
  { id: 'pull', text: 'Pull something: any row or pullover', done: d => has(d, m => m.pattern === 'pull') },
  { id: 'legs', text: 'Do a squat or a lunge', done: d => has(d, m => m.pattern === 'squat') },
  { id: 'hinge', text: 'Hinge: deadlift, swing or bridge', done: d => has(d, m => m.pattern === 'hinge' && m.kind === 'lift') },
  { id: 'press', text: 'Press or push something', done: d => has(d, m => m.pattern === 'push') },
  { id: 'stretch', text: 'Finish the stretches', done: d => d.some(s => s.stretched) },
  { id: 'warm', text: 'Do the whole warm-up', done: d => d.some(s => s.warmed) },
  { id: 'reps100', text: 'Collect 100 reps', done: d => sum(d, repsOf) >= 100 },
  { id: 'ton', text: 'Move a tonne in total', done: d => sum(d, tonnage) >= 1000 },
  { id: 'new', text: 'Try an exercise you have not done for two weeks', done: (d, before) => { const recent = new Set(before.filter(s => d.length && d[0].ended - s.ended < 14 * DAY).flatMap(s => s.items.map(i => i.move))); return has(d, m => m.kind === 'lift' && !recent.has(m.id)); } },
];
const has = (day, ok) => day.some(s => s.items?.some(i => MOVES[i.move] && ok(MOVES[i.move])));
/** The three quests of a day, the same for everyone in the household. */
export function quests(sessions, now = Date.now()) {
  const key = dayKey(now), today = sessions.filter(s => dayKey(s.ended) === key), before = sessions.filter(s => s.ended < startOfDay(now));
  return random(`quest${key}`).shuffle(QUESTS).slice(0, 3).map(q => ({ id: q.id, text: q.text, done: today.length > 0 && q.done(today, before) }));
}

// ---- Experience ----
const FEELING = { easy: 1, good: 1.05, hard: 1.1 };
/** Points for one session: time counts most, so an easy day is worth something too. Chains of clean repetitions come on top, as many as the player showed. */
export const xpOf = s => bonus(s.chains) + Math.round((minutesOf(s) * 10 + Math.min(60, repsOf(s) / 5) + (s.warmed ? 15 : 0) + (s.stretched ? 20 : 0)) * (FEELING[s.feel] ?? 1));
const RANKS = ['Fresh Iron', 'Steady Hands', 'Hinge Artist', 'Bell Ringer', 'Iron Regular', 'Swing Smith', 'Rack Master', 'Heavy Hitter', 'Grip Reaper', 'Iron Will', 'Force of Nature', 'Living Legend'];
/** Points needed to reach a level. Each level takes a little longer than the one before. */
export const xpFor = level => Math.round(150 * (level - 1) + 50 * (level - 1) * (level - 2));
export function level(xp) {
  let n = 1; while (xp >= xpFor(n + 1)) n++;
  return { level: n, name: RANKS[Math.min(RANKS.length - 1, Math.floor((n - 1) / 2))], xp, from: xpFor(n), to: xpFor(n + 1), part: (xp - xpFor(n)) / (xpFor(n + 1) - xpFor(n)) };
}
export function xp(sessions) {
  const days = new Map(); let points = sum(sessions, xpOf);
  for (const s of sessions) days.set(dayKey(s.ended), s.ended);
  for (const t of days.values()) points += 25 * quests(sessions.filter(s => s.ended <= startOfDay(t, 1)), t).filter(q => q.done).length;
  return points;
}

// ---- Bells to collect ----
export const SKINS = [
  { id: 'one', name: 'One Bell', level: 1, look: { bell: 'pop', band: 'on-pop', shine: 0.3 } },
  { id: 'iron', name: 'Cast iron', level: 2, look: { bell: '#23262b', dark: '#6a707d', band: 'pop', shine: 0.3 } },
  { id: 'comp', name: 'Competition', level: 3, look: { bell: 'code', band: '#d9dde2', shine: 0.55 } },
  { id: 'chalk', name: 'Chalk', level: 5, look: { bell: '#efece4', band: '#b9b4a8', shine: 0.15 } },
  { id: 'copper', name: 'Copper', level: 8, look: { bell: '#b5643c', band: '#e4a07c', shine: 0.85 } },
  { id: 'jade', name: 'Jade', level: 11, look: { bell: '#2e8b6b', band: '#a9e0c6', shine: 0.75 } },
  { id: 'chrome', name: 'Chrome', level: 15, look: { bell: '#c9d1da', band: '#ffffff', shine: 1 } },
  { id: 'gold', name: 'Gold', level: 20, look: { bell: '#e0a92e', band: '#fff0b8', shine: 1 } },
];

// ---- Badges ----
const count = (sessions, ids) => sum(sessions, s => sum((s.items ?? []).filter(i => ids.includes(i.move)), i => i.reps ?? 0));
const lifts = () => list('lift'), longest = sessions => Math.max(0, ...sessions.flatMap(s => s.chains ?? []));
const BADGES = [
  ['first', 'First Lift', 'Finish a workout', 1, s => s.length],
  ['ten', 'Regular', 'Finish 10 workouts', 10, s => s.length],
  ['fifty', 'Half Century', 'Finish 50 workouts', 50, s => s.length],
  ['hundred', 'Centurion', 'Finish 100 workouts', 100, s => s.length],
  ['week1', 'Kept a Promise', 'Reach your weekly goal', 1, (s, x) => x.streak.best],
  ['week4', 'Four in a Row', 'Reach it four weeks running', 4, (s, x) => x.streak.best],
  ['week12', 'Whole Season', 'Twelve weeks running', 12, (s, x) => x.streak.best],
  ['swing1k', 'Swing Thing', '1,000 swings', 1000, s => sum(s, swings)],
  ['swing10k', 'Ten Thousand', '10,000 swings', 10000, s => sum(s, swings)],
  ['ton10', 'Moving House', 'Move 10 tonnes', 10000, s => sum(s, tonnage)],
  ['ton100', 'Freight Train', 'Move 100 tonnes', 100000, s => sum(s, tonnage)],
  ['getup', 'Rise and Shine', '50 Turkish get-ups', 50, s => count(s, ['get-up'])],
  ['patterns', 'Full Spectrum', 'Hinge, squat, push, pull, carry and core within a week', 6, s => { let best = 0; for (const a of s) best = Math.max(best, new Set(s.filter(b => b.ended <= a.ended && a.ended - b.ended < 7 * DAY).flatMap(b => b.items.map(i => MOVES[i.move]).filter(m => m?.kind === 'lift' && m.pattern !== 'skill').map(m => m.pattern))).size); return best; }],
  ['explorer', 'Explorer', 'Try 20 different exercises', 20, (s, x) => lifts().filter(m => x.practice[m.id]).length],
  ['collector', 'Completionist', 'Try every exercise', lifts().length, (s, x) => lifts().filter(m => x.practice[m.id]).length],
  ['stretch', 'Long Game', 'Finish the stretches 25 times', 25, s => s.filter(a => a.stretched).length],
  ['formats', 'Variety Show', 'Try every kind of workout', Object.keys(FORMATS).length, s => new Set(s.map(a => a.format).filter(f => FORMATS[f])).size],
  ['easy', 'Smart Rest', 'Take 5 easy days', 5, s => s.filter(a => a.format === 'recover').length],
  ['dawn', 'Early Bell', 'Train before 7 in the morning', 1, s => s.filter(a => new Date(a.ended).getHours() < 7).length],
  ['chain10', 'Squeaky Clean', '10 clean reps in a row in front of the camera', 10, s => longest(s)],
  ['chain50', 'Flawless', '50 clean reps in a row in front of the camera', 50, s => longest(s)],
  ['tests', 'Know Your Numbers', 'Do a challenge three times', 3, s => Math.max(0, ...Object.keys(TESTS).map(t => s.filter(a => a.format === `test:${t}` && a.score > 0).length))],
];
export function badges(sessions, goal = 3, now = Date.now()) {
  const x = { streak: streak(sessions, goal, now), practice: practice(sessions) };
  return BADGES.map(([id, name, text, need, value]) => { const v = value(sessions, x); return { id, name, text, need, value: Math.min(need, v), done: v >= need }; });
}

// ---- Records and totals ----
/** Best results: challenges, rounds against the clock, and the biggest day. */
export function records(sessions) {
  const out = [];
  for (const [id, t] of Object.entries(TESTS)) {
    const tries = sessions.filter(s => s.format === `test:${id}` && s.score > 0).sort((a, b) => a.ended - b.ended);
    if (tries.length) { const best = tries.reduce((a, b) => (b.score > a.score ? b : a)); out.push({ id, name: t.name, unit: t.unit, best: best.score, bell: best.bell, when: best.ended, tries: tries.map(s => ({ when: s.ended, score: s.score, bell: s.bell })) }); }
  }
  return out;
}
const THINGS = [[25, 'a big bag of dog food'], [70, 'a baby elephant’s breakfast'], [180, 'an upright piano’s little brother'], [270, 'a grizzly bear'], [480, 'a concert grand piano'], [800, 'a dairy cow and her calf'], [1200, 'a small car'], [2300, 'a hippo'], [6000, 'an African elephant'], [12000, 'a city bus'], [40000, 'a humpback whale'], [77000, 'a space shuttle'], [140000, 'a blue whale'], [400000, 'a jumbo jet at take-off']];
/** Something that weighs about as much, for a feel of the number. */
export const like = kg => { let best = null; for (const t of THINGS) if (kg >= t[0]) best = t; if (!best) return null; const n = Math.floor(kg / best[0]); return n > 1 ? `${n} × ${best[1].replace(/^an? /, '')}` : best[1]; };

/** Sets per muscle in the last seven days. */
export function weekly(sessions, now = Date.now()) {
  const out = Object.fromEntries(Object.keys(MUSCLES).map(m => [m, 0]));
  for (const s of sessions) if (now - s.ended < 7 * DAY) for (const i of s.items ?? []) { const m = MOVES[i.move]; if (m?.kind === 'lift') for (const [k, part] of Object.entries(m.muscles)) if (part >= 0.5) out[k] += i.sets * (part >= 0.8 ? 1 : 0.5); }
  return out;
}

/** The same workout: same exercises, same length, same bell. */
export const same = (a, b) => a.format === b.format && a.minutes === b.minutes && a.bell === b.bell && a.picks?.join() === b.picks?.join();
// Challenges have fixed durations and movements. Round workouts also need the same plan.
export function personalBest(sessions, workout) {
  const challenge = workout.format.startsWith('test:') && TESTS[workout.format.slice(5)];
  if (!challenge && workout.format !== 'density') return null;
  let best = null;
  for (const s of sessions) {
    if (s.format !== workout.format || s.bell !== workout.bell || !(s.score > 0)) continue;
    if (!challenge && !same(s, workout)) continue;
    if (s.score > (best ?? 0)) best = s.score;
  }
  return best;
}

/** What one finished workout changed: points, level, badges, opened exercises and records. */
export function gains(before, session, profile) {
  const after = [...before, session], now = session.ended, was = { xp: xp(before), badges: badges(before, profile.days, now) }, is = { xp: xp(after), badges: badges(after, profile.days, now) };
  const old = records(before).find(r => `test:${r.id}` === session.format), best = personalBest(before, session);
  return {
    xp: is.xp - was.xp, level: level(is.xp), up: level(is.xp).level > level(was.xp).level, badges: is.badges.filter((b, i) => b.done && !was.badges[i].done), streak: streak(after, profile.days, now),
    week: streak(after, profile.days, now).done === profile.days && streak(before, profile.days, now).done < profile.days,
    quests: quests(after, now).filter((q, i) => q.done && !quests(before, now)[i].done), record: session.score > 0 && session.format.startsWith('test:') && session.score > (old?.best ?? 0), previous: old?.best, best, rounds: session.format === 'density' ? best : null,
    skin: SKINS.find(k => k.level > level(was.xp).level && k.level <= level(is.xp).level),
  };
}
export { daysBetween };
