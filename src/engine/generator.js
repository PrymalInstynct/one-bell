// Builds workouts from what is rested, what was done lately, the goal and the time.
import { MOVES, list } from '../data/moves.js';
import { DAY } from './days.js';
import { FORMATS, TESTS, measure, total, worked } from './formats.js';
import { random } from './random.js';
import { MUSCLES, readiness, readyFor } from './recovery.js';
import { LEVELS, allowed, careful, target } from './skills.js';

export const GOALS = {
  balance: { name: 'All-round', line: 'A bit of everything', likes: {} },
  strength: { name: 'Stronger', line: 'Heavier work, more rest', likes: { pairs: 3, ladder: 3, complex: 2, classic: 2, emom: 1.5, intervals: 0.6, tabata: 0.4, density: 0.7 } },
  fitness: { name: 'Fitter', line: 'More breath, less rest', likes: { intervals: 2.5, density: 2.5, tabata: 2, countdown: 2, cards: 1.7, emom: 1.5, ladder: 0.5 } },
  muscle: { name: 'More muscle', line: 'More sets, close to tired', likes: { pairs: 3, density: 2, countdown: 1.8, emom: 1.4, cards: 1.2, classic: 0.6, tabata: 0.6 } },
};
/** The mix of patterns to aim for over ten days. */
const SHARE = { hinge: 0.22, squat: 0.2, push: 0.18, pull: 0.18, core: 0.12, carry: 0.07, skill: 0.03 };

function context(profile, sessions, { now, minutes, seed, bell }) {
  const ready = readiness(sessions, now), rng = random(seed), tier = LEVELS[profile.level]?.tier ?? 1;
  const last = {}, sets = {}; let all = 0;
  for (const s of sessions) for (const i of s.items ?? []) {
    last[i.move] = Math.max(last[i.move] ?? 0, s.ended);
    const p = MOVES[i.move]?.pattern;
    if (now - s.ended < 10 * DAY && SHARE[p]) { sets[p] = (sets[p] ?? 0) + i.sets; all += i.sets; }
  }
  const open = allowed(profile, sessions), has = id => open.some(m => m.id === id);
  const need = p => (all < 6 ? 1 : Math.max(0.6, Math.min(1.7, SHARE[p] / Math.max(0.02, (sets[p] ?? 0) / all))));
  const fresh = id => { const days = last[id] ? (now - last[id]) / DAY : null; return days === null ? 1.2 : days < 1.5 ? 0.45 : days < 3 ? 0.7 : days < 7 ? 1 : 1.2; };
  const score = m => readyFor(m, ready) ** 2 * need(m.pattern) * fresh(m.id) * (profile.liked?.includes(m.id) ? 1.5 : 1) * (m.tier === 1 && tier > 2 ? 0.75 : 1);
  const taken = new Set();
  const choose = list => {
    if (!list.length) return undefined;
    const w = list.map(m => score(m) ** 3), sum = w.reduce((a, b) => a + b, 0);
    let x = rng.next() * sum, i = 0;
    while (i < list.length - 1 && (x -= w[i]) > 0) i++;
    taken.add(list[i].id);
    return list[i];
  };
  /** One movement from these patterns that is not in the workout yet. The filter gives way before the pattern does. */
  const one = (patterns, ok = () => true) => {
    const free = open.filter(m => patterns.includes(m.pattern) && !taken.has(m.id));
    return choose(free.filter(ok)) ?? choose(free) ?? choose(open.filter(m => !taken.has(m.id)));
  };
  const safe = kind => list(kind).filter(m => !careful(m, profile) && !profile.hidden?.includes(m.id));
  const drills = (patterns, n) => {
    const pool = rng.shuffle(safe('warmup')), out = [];
    for (let i = 0; out.length < n && i < patterns.length * 3; i++) { const p = patterns[i % patterns.length], m = pool.find(x => x.for.includes(p) && !out.includes(x) && x.id !== 'jumping-jack'); if (m) out.push(m); }
    return out;
  };
  const stretches = (n, muscles) => {
    const load = muscles ?? Object.fromEntries(Object.entries(ready).map(([m, x]) => [m, 1 - x + 0.05]));
    const value = m => Object.entries(m.muscles).reduce((s, [k, part]) => s + part * (load[k] ?? 0), 0);
    const pool = safe('stretch').filter(m => m.id !== 'box-breathing').map(m => ({ m, v: value(m) * (0.8 + rng.next() * 0.4) })).sort((a, b) => b.v - a.v);
    return pool.slice(0, n).map(x => x.m);
  };
  return { ready, rng, tier, open, has, safe, one, drills, stretches, long: minutes >= 30, amount: m => target(m, bell, sessions).amount, minutes };
}

const clock = (m, seconds, block) => (m.sides === 2 ? ['L', 'R'] : [null]).map(side => ({ do: 'work', move: m.id, side, seconds, soft: block }));
/** Time for warm-up, work and stretching. */
const split = minutes => { const warm = minutes <= 8 ? 60 : minutes <= 12 ? 100 : minutes <= 22 ? 200 : 270, stretch = minutes <= 8 ? 60 : minutes <= 12 ? 90 : minutes <= 22 ? 170 : 240; return { warm, stretch, main: minutes * 60 - warm - stretch }; };

function warmup(c, moves, seconds) {
  const patterns = [...new Set(moves.map(m => m.pattern))], safe = c.safe('warmup'), preferred = c.rng.next() < 0.6 ? 'jumping-jack' : 'arm-circle';
  const start = safe.find(m => m.id === preferred) ?? safe.find(m => ['jumping-jack', 'arm-circle'].includes(m.id)) ?? safe[0];
  const steps = start ? clock(start, 30, 'warm') : [];
  for (const m of c.drills(patterns, 6)) { if (m === start) continue; const next = clock(m, m.sides === 2 ? 20 : 30, 'warm'); if (worked([...steps, ...next]) > seconds + 10 && steps.length > 1) break; steps.push(...next); }
  if (seconds > 150) { const first = moves.find(m => m.unit === 'reps' && m.pattern !== 'skill'); if (first) steps.push(...clock(first, first.sides === 2 ? 20 : 30, 'warm').map(s => ({ ...s, note: 'Practice set: easy and exact' }))); }
  return steps;
}
function cooldown(c, muscles, seconds) {
  const steps = [];
  for (const m of c.stretches(8, muscles)) { const next = clock(m, 30, 'stretch'); if (worked([...steps, ...next]) > seconds - 20 && steps.length) break; steps.push(...next); }
  if (seconds > 150 && c.safe('stretch').includes(MOVES['box-breathing'])) steps.push({ do: 'work', move: 'box-breathing', side: null, seconds: 48, soft: 'stretch' });
  return steps;
}

/** What a list of steps adds up to, per movement. */
export function tally(steps) {
  const out = new Map();
  for (const s of steps) {
    if (s.do !== 'work' || s.soft) continue;
    const m = measure(s), was = out.get(s.move) ?? { move: s.move, sets: 0, reps: 0, seconds: 0 };
    out.set(s.move, { move: s.move, sets: was.sets + m.sets, reps: was.reps + m.reps, seconds: was.seconds + m.seconds });
  }
  return [...out.values()].map(i => ({ ...i, sets: Math.round(i.sets * 10) / 10, seconds: Math.round(i.seconds) }));
}
/** How much each muscle works, 0..1. */
export function muscles(moves) {
  const out = {};
  for (const m of moves) for (const [k, x] of Object.entries(m.muscles)) out[k] = Math.max(out[k] ?? 0, x * (m.kind === 'lift' ? 1 : 0.5));
  return out;
}
const words = list => list.map(m => MUSCLES[m].toLowerCase()).join(' and ');
function reason(moves, ready) {
  const work = Object.entries(muscles(moves)).filter(([, x]) => x >= 0.8), rested = work.filter(([m]) => ready[m] > 0.8).map(([m]) => m).slice(0, 2);
  const spared = Object.entries(ready).filter(([m, x]) => x < 0.65 && !work.some(([k]) => k === m)).sort((a, b) => a[1] - b[1]).map(([m]) => m).slice(0, 2);
  if (rested.length && spared.length) return `Uses your rested ${words(rested)}. Goes easy on your ${words(spared)}.`;
  if (spared.length) return `Goes easy on your ${words(spared)}.`;
  return rested.length ? `Focus on ${words(rested)}, all well rested.` : 'A steady session at your own pace.';
}

/**
 * The rests of one workout. `wish` is what the person wants, or null when the format decides: `rest` of this workout first, then the usual one from the profile.
 * `auto` collects what the format would do, as [shortest, longest], for every rest this workout has.
 */
function pauses(f, profile, rest) {
  const auto = {}, wish = kind => (kind in rest ? rest[kind] : f.keep?.includes(kind) ? null : profile.rest?.[kind]) ?? null;
  return { auto, wish, rest: (kind, usual) => {
    auto[kind] = [Math.min(usual, auto[kind]?.[0] ?? usual), Math.max(usual, auto[kind]?.[1] ?? usual)];
    const seconds = wish(kind) ?? usual;
    return [{ do: 'rest', seconds, kind }]; // also when it is 0: the player passes over it, and can make it longer later
  } };
}

/** Puts a workout together. `picks` keeps chosen movements, for swaps and repeats. `rest` has the rests chosen for this workout only: seconds, or null for what the format does. */
export function build(profile, sessions, { format, minutes = 20, seed, bell = profile.bell, picks, rest = {}, now = Date.now() }) {
  if (format.startsWith('test:')) return test(profile, sessions, { id: format.slice(5), bell, seed, now });
  const f = FORMATS[format], c = context(profile, sessions, { now, minutes, seed, bell }), time = split(minutes), soft = format === 'recover';
  c.seconds = soft ? minutes * 60 : time.main;
  const { auto, ...own } = pauses(f, profile, rest); Object.assign(c, own);
  const chosen = picks ? picks.map(id => MOVES[id]) : f.pick(c).filter(Boolean);
  const main = f.make(c, chosen).map(b => ({ ...b, kind: 'main' })), used = [...new Set(main.flatMap(b => b.steps.map(s => s.move)).filter(Boolean))].map(id => MOVES[id]);
  const blocks = soft ? main.map(b => ({ ...b, steps: b.steps.map(s => (MOVES[s.move]?.kind === 'lift' ? s : { ...s, soft: 'warm' })) })) : [
    { name: 'Warm-up', kind: 'warm', steps: warmup(c, used, time.warm) }, ...main, { name: 'Stretch', kind: 'stretch', steps: cooldown(c, muscles(used), time.stretch) }];
  const seconds = blocks.reduce((s, b) => s + (b.cap ?? total(b.steps)), 0);
  return {
    seed, format, bell, minutes, rest, auto, chosen: Object.fromEntries(Object.keys(auto).map(k => [k, c.wish(k)])), seconds: Math.round(seconds), title: random(`${seed}name`).pick(f.names), picks: chosen.map(m => m.id), blocks, muscles: muscles(used), why: soft ? 'All easy. Good for a day between harder ones.' : reason(used, c.ready),
    fresh: Math.round(100 * used.reduce((s, m) => s + readyFor(m, c.ready), 0) / used.length),
  };
}
function test(profile, sessions, { id, bell, seed, now }) {
  const t = TESTS[id], m = MOVES[t.move], c = context(profile, sessions, { now, minutes: 15, seed, bell });
  const blocks = [{ name: 'Warm-up', kind: 'warm', steps: warmup(c, [m], 220) }, { name: t.name, kind: 'main', test: id, steps: [{ do: 'work', move: m.id, side: null, seconds: t.seconds, count: t.unit }] }, { name: 'Stretch', kind: 'stretch', steps: cooldown(c, m.muscles, 120) }];
  return { seed, format: `test:${id}`, bell, minutes: 15, seconds: Math.round(blocks.reduce((s, b) => s + total(b.steps), 0)), title: t.name, picks: [m.id], blocks, muscles: m.muscles, why: t.line, fresh: Math.round(100 * readyFor(m, c.ready)) };
}

/** Replaces one movement by another of the same pattern. */
export function swap(profile, sessions, workout, id, now = Date.now()) {
  const old = MOVES[id], c = context(profile, sessions, { now, minutes: workout.minutes, seed: `${workout.seed}${workout.picks.join()}${id}`, bell: workout.bell });
  const rest = m => m.id !== id && !workout.picks.includes(m.id);
  const pool = old.kind === 'lift' ? c.open.filter(m => rest(m) && m.pattern === old.pattern) : c.safe(old.kind).filter(rest);
  const same = pool.filter(m => m.sides === old.sides && m.unit === old.unit), next = c.rng.pick(same.length ? same : pool);
  return next ? build(profile, sessions, { ...workout, picks: workout.picks.map(p => (p === id ? next.id : p)), now }) : workout;
}

/** The formats that suit someone right now, with weights. */
export function options(profile, sessions, { minutes, now, seed }) {
  const c = context(profile, sessions, { now, minutes, seed, bell: profile.bell }), recent = [...sessions].sort((a, b) => b.ended - a.ended).slice(0, 4).map(s => s.format), main = split(minutes).main / 60;
  return Object.entries(FORMATS).filter(([, f]) => c.tier >= (f.tier ?? 1) && minutes >= Math.min(f.min, 10) && main >= f.min * 0.55 && (!f.max || minutes <= f.max) && (!f.fit || f.fit(c)))
    .map(([id, f]) => { const seen = recent.indexOf(id); return { id, family: f.family, weight: (GOALS[profile.goal]?.likes[id] ?? 1) * (seen === 0 ? 0.15 : seen === 1 ? 0.4 : seen > 1 ? 0.7 : 1.1) }; });
}
/** The number of the next hand after `n` that opens with something other than `workout`. */
export function redeal(profile, sessions, options, n, workout) {
  const again = c => c.title === workout.title || c.picks.join() === workout.picks.join();
  for (let i = n + 1; i < n + 20; i++) if (!again(deal(profile, sessions, { ...options, seed: `${options.seed}-${i}` })[0])) return i;
  return n + 1;
}
/** Three workouts to choose from: the best fit, something different, and a short or easy one. */
export function deal(profile, sessions, { minutes = profile.minutes ?? 20, now = Date.now(), seed }) {
  const rng = random(seed), ready = readiness(sessions, now), big = ['quads', 'glutes', 'hamstrings', 'shoulders', 'lats', 'upperback', 'abs'];
  const rested = big.reduce((s, m) => s + ready[m], 0) / big.length, today = sessions.some(s => now - s.ended < 8 * 3600e3 && s.format !== 'recover');
  // A person can hide every lift they know. Keep the easy day available.
  if (!allowed(profile, sessions).length) {
    const easy = build(profile, sessions, { format: 'recover', minutes: Math.min(minutes, 15), seed, now });
    return easy.picks.length ? [{ ...easy, role: 'Easy day' }] : [];
  }
  const pool = options(profile, sessions, { minutes, now, seed }), draw = list => { let x = rng.next() * list.reduce((s, o) => s + o.weight, 0); for (const o of list) if ((x -= o.weight) <= 0) return o; return list.at(-1); };
  const hard = pool.filter(o => !['recover', 'short'].includes(o.family)), first = draw(hard.length ? hard : pool), others = hard.filter(o => o.family !== first.family && o.id !== first.id), second = draw(others.length ? others : hard.filter(o => o.id !== first.id).concat(first));
  const easy = { format: 'recover', minutes: Math.min(minutes, 15) }, short = { format: 'snack', minutes: 8 }, tired = today || rested < 0.55;
  const cards = [{ format: first.id, minutes }, { format: second.id, minutes }, tired ? easy : short];
  return (tired ? [cards[2], cards[0], cards[1]] : cards).map((o, i) => ({ ...build(profile, sessions, { ...o, seed: `${seed}-${i}`, now }), role: tired ? ['Best for today', 'If you feel great', 'Something else'][i] : ['Best fit', 'Something different', 'Short on time'][i] }));
}
