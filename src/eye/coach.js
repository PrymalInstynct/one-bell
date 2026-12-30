// Watches one set: counts, judges each repetition and decides what is worth saying. No camera and no screen here: bodies in, events out.
import { MOVES } from '../data/moves.js';
import { duration, pose } from '../figure/solve.js';
import { details, fromFigure, measures, turned } from './body.js';
import { ends, farthest, flip, follow, legsOf, place, track } from './count.js';
import { CHECKS, checksFor, seenFrom } from './form.js';
import { lost, turnsOf } from './lost.js';

/** These end lying down, so the repetition is over at the low end. */
const LYING = new Set(['get-up', 'half-get-up', 'sit-up-press']);
/** Around the head, one way or the other: only in front and right behind the head does the body look the same both ways, so those are the ends. Back in front, a round is done. */
const AROUND = { halo: [0, 0.5] };
/** The hands go around the body here, half the time out of sight. */
const HIDDEN = new Set(['slingshot', 'figure-eight']);
/** Which check a repetition fails that turns around too early: at the low end, and at the high end. The quick lifts turn around where they like. */
const QUICK = ['swing', 'one-hand-swing', 'hand-to-hand-swing', 'clean', 'high-pull', 'snatch', 'thruster', 'push-press'];
const early = (move, end) => (QUICK.includes(move) ? null : checksFor(move).find(id => (end === 'low' ? ['depth', 'tip'] : ['tall', 'lock', 'bridge', 'over']).includes(id)) ?? null);
const plans = new Map();
/** How to watch a movement, worked out from its figure: the ends for each side, and whether both ends count (left and right in turn). */
export function plan(move) {
  if (plans.has(move)) return plans.get(move);
  const m = MOVES[move], pace = duration(m.frames) / m.beats, doneAt = LYING.has(move) || AROUND[move] ? 'low' : 'high', own = ends(m.frames, AROUND[move]), far = farthest(own, track(m.frames));
  let turns = 0;
  if (m.beats > 1) { const see = follow({ pace, doneAt, far }), one = track(m.frames, 40); for (let k = 0; k < 4; k++) one.forEach((x, i) => { const p = place(own, x.m); if (see(p.at, p.off, (k + i / 40) * pace * m.beats)?.rep && k) turns++; }); }
  const start = place(own, track(m.frames, 1)[0].m).at, fresh = m.beats === 1 && (doneAt === 'high' ? start > 0.7 : start < 0.3);
  const p = { pace, doneAt, fresh, far, tilt: details(fromFigure(pose(m.frames, 0))).level[0], both: m.beats > 1 && turns <= 4, counts: m.kind === 'lift' && m.unit === 'reps' && !HIDDEN.has(move), turns: turnsOf(Array.from({ length: 4 }, () => track(m.frames).map(x => x.m)).flat(), 4 * m.beats), R: own, L: m.sides === 2 ? ends(flip(m.frames)) : null };
  plans.set(move, p); return p;
}
export const counts = move => plan(move).counts;
/** Is there anything the camera can do for this movement? */
export const watches = move => Object.hasOwn(MOVES, move) && MOVES[move].kind === 'lift' && (counts(move) || checksFor(move).length > 0);
/** What it does for this movement, in words that promise no more than that. */
export const helps = move => (!checksFor(move).length ? 'It counts your reps. It can’t judge your form in this one.' : counts(move) ? 'It counts your reps and tells you what to change.' : 'It watches your form and tells you what to change.');
/** Is the body level with the floor the whole time, as in a row or a push-up? */
const flat = move => { const { from, way } = plan(move).R; return Math.min(from.lean, from.lean + way.lean) > 40; };
/** On the back the whole time? The camera sees too little of that body to call a movement wrong. */
const lying = move => { const { from, way } = plan(move).R; return Math.min(from.lean, from.lean + way.lean) > 75; };
/** Where to stand: so that every check can be judged, and on your feet so that you still see the screen. */
export const spot = move => ((MOVES[move].view.angle ?? 60) <= 35 ? 'Face the camera' : flat(move) ? 'Turn your side to the camera' : 'Turn halfway to the side');

/** How much of this body is in view: 'none', 'part' or 'ok'. Lying on the floor, the feet may be out of it. */
export const sight = (b, move) => (!b ? 'none' : Math.max(b.R.shoulder[3], b.L.shoulder[3]) < 0.4 || (Math.max(b.R.ankle[3], b.L.ankle[3]) < 0.3 && !LYING.has(move)) ? 'part' : 'ok');

const middle = list => { const a = [...list].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
const typical = (frames, share = 0.5) => name => { const v = frames.filter(f => f.m[name][1] >= 0.5).map(f => f.m[name][0]).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length * share)] : null; };
const legs = (frames, share) => { const v = frames.map(f => f.legs).filter(x => x !== null).sort((x, y) => x - y); return v.length ? v[Math.floor((v.length - 1) * share)] : null; };
const QUIET = 7; // seconds between two remarks
/** One letter for each repetition, in order. `half` is one that turned around too early and does not count. In a hold only the faults leave one. */
export const MARK = { clean: 'c', fault: 'x', unsure: '?', half: 'h' };

const SETTLED = 0.25; // seconds without getting any further: the end of the repetition is reached
const WAIT = 1.2; // the same for someone who still has a bit to go

export function coach(move, side = null) {
  const p = plan(move), ids = checksFor(move), sides = p.L ? ['R', 'L'] : ['R'], state = { reps: 0, marks: '', at: null, view: 'none', last: null, cues: {} };
  const eyes = sides.map(s => ({ side: s, end: p[s], legs: legsOf(p[s]), done: [], odd: null, frames: [], sees: (p.both ? ['high', 'low'] : [p.doneAt]).map(doneAt => follow({ pace: p.both ? p.pace * 2 : p.pace, doneAt, fresh: p.fresh, far: p.far })) }));
  const times = [], told = {}, trust = {}; let spoke = -Infinity, lastSeen = null, held = null, fixing = null, open = null, tries = 0, lead = eyes.find(e => e.side === side) ?? eyes[0]; const astray = p.counts && p.turns >= 1 && p.pace < 4 && !lying(move) && !AROUND[move] ? lost(p) : null; // very slow movements, those on the back, those with the hands behind the head and those without a clear there and back would set it off by themselves

  /** Is the part of the body in view that a repetition stopped short with? */
  const sees = (eye, id) => (['lock', 'over'].includes(id) ? (p.L ? trust[`elbow${eye.side}`] : Math.max(trust.elbowR, trust.elbowL)) : Math.max(trust.thighR, trust.thighL)) >= 0.5;
  /** How long the way down takes, taken from the stretch between 75 and 30 percent, where the speed is even. Undefined when it began below that, as in a press from the floor. */
  const fall = (frames, low, high) => {
    const way = high - low, end = frames.findIndex(f => f.at === low), at = (k, share) => { const x = low + share * way, [a, b] = [frames[k - 1], frames[k]]; return a.time + (b.time - a.time) * (a.at - x) / (a.at - b.at); };
    let k = end; while (k > 0 && frames[k - 1].at < low + 0.75 * way) k--; if (k === 0) return undefined;
    let i = k; while (i < end && frames[i].at >= low + 0.3 * way) i++; return (at(i, 0.3) - at(k, 0.75)) / 0.45;
  };
  /** Runs the checks on the time since then: which ones fail, and how sure that is. */
  const judge = (eye, since) => {
    const all = eye.frames.filter(f => f.at !== null && f.time >= since), by = [...all].sort((a, b) => a.at - b.at); if (by.length < 3) return { faults: [], sure: false, turn: false };
    const [bottom, top] = [by[0].at, by.at(-1).at], near = Math.max(0.06, (top - bottom) * 0.12), lows = by.filter(f => f.at <= bottom + 2.5 * near), tops = by.filter(f => f.at >= top - 2.5 * near), turn = middle(by.map(f => f.turned));
    const c = { low: typical(by.filter(f => f.at <= bottom + near)), high: typical(by.filter(f => f.at >= top - near)), most: typical(tops, 0.8), all: typical(by), sunk: legs(lows, 0.2), stand: legs(tops, 0.8), top: middle(by.filter(f => f.at >= top - near).map(f => f.at)), fall: fall(all, bottom, top), side: p.L ? eye.side : null, tilt: eye.side === 'L' ? -p.tilt : p.tilt, move };
    const found = ids.map(id => (seenFrom(id, turn) ? CHECKS[id].test(c) : null));
    // Nothing found means little when most of it could not be seen. `turn`: standing differently would help.
    return { faults: ids.filter((_, i) => found[i]), sure: found.filter(f => f === true || f === false).length * 2 > found.filter(f => f !== undefined).length, turn: ids.some(id => !seenFrom(id, turn)) };
  };
  /** Keeps the faults and picks a remark for the voice: only for a fault that comes back, and not all the time. */
  const note = (faults, time) => {
    for (const id of ids) told[id] = faults.includes(id) ? (told[id] ?? 0) + 1 : Math.max(0, (told[id] ?? 0) - 1);
    for (const id of faults) state.cues[id] = (state.cues[id] ?? 0) + 1;
    if (time - spoke <= QUIET) return []; let cue = null;
    const id = faults.filter(f => told[f] >= 2).sort((a, b) => told[b] - told[a])[0];
    if (id) { cue = { id, say: CHECKS[id].say }; fixing = { id, good: 0 }; } else if (fixing && !faults.includes(fixing.id) && ++fixing.good >= 2) { cue = { id: null, say: 'That’s it' }; fixing = null; }
    if (!cue) return []; spoke = time; return [{ type: 'cue', ...cue }];
  };
  /** Judges the last repetition: once the body has `settled` at its end, or when the time for it is over. */
  const close = (time, out, settled = false) => {
    if (!open) return; const { faults, sure, turn } = judge(open.eye, open.rep.since), { n } = open; if (settled && faults.some(id => CHECKS[id].late)) return;
    open = null; if (!ids.length) return;
    const verdict = faults.length ? 'fault' : sure ? 'clean' : 'unsure'; state.marks += MARK[verdict]; out.push({ type: 'judged', n, verdict, faults, ...(verdict === 'unsure' && { turn }) }, ...note(faults, time));
  };

  return {
    state,
    /** One look at the body, or null when nobody is there. Returns what happened: `rep` at once, `judged` a moment later, `short` for one that does not count, `held` for two seconds of a hold with a fault, `lost` for steady movement that is something else, and `cue` for the voice. */
    see(body, time) {
      const out = [];
      if (!body) { if (lastSeen === null || time - lastSeen > 0.7) { state.view = 'none'; state.at = null; } return out; }
      lastSeen = time;
      const m = { ...measures(body), ...details(body) }, turn = turned(body);
      // A point that flickers in and out of sight must not push the result around, so trust in it changes slowly.
      const steady = Object.fromEntries(Object.entries(m).map(([k, [v, seen]]) => [k, [v, (trust[k] = (trust[k] ?? seen) + 0.2 * (seen - (trust[k] ?? seen)))]])), of = eyes.map(e => place(e.end, steady));
      state.view = of.every(x => x.at === null) ? 'part' : sight(body, move); state.turned = turn;
      eyes.forEach((e, i) => {
        // An arm out of sight says nothing for itself: what it looked like before fades.
        e.at = of[i].at; if (e.odd === null) e.odd = of[i].off; else e.odd += ((of[i].off ?? 3) - e.odd) * Math.min(1, (time - e.time) / 1.5); e.time = time;
        e.frames.push({ m, at: of[i].at, legs: place(e.legs, steady).at, time, turned: turn }); if (e.frames.length > 400) e.frames.shift();
        if (!p.counts) return;
        for (const see of e.sees) {
          const r = see(of[i].at, of[i].off, time); if (!r) continue;
          if (r.rep) e.done.push(r.rep); else if (r.left && open?.eye === e) close(time, out); else if ('short' in r && e === lead) { // the first try before any repetition may be the bell on its way into position
            const id = early(move, r.end); if (id && sees(e, id) && (r.end === 'low' || state.reps || tries++)) out.push({ type: 'short', at: r.short, end: r.end, id }); }
        }
      });
      // The arm that looks like the movement is the one that works. It takes more to leave the arm from the plan than to come back to it; hands may change in the middle of a set.
      for (const e of eyes) if (e !== lead && e.odd !== null && (lead.odd === null || e.odd < lead.odd - (lead.side === side && e.done.length < 2 ? 1 : 0.25))) lead = e;
      state.at = lead.at === null ? null : Math.max(0, Math.min(1, lead.at)); state.side = p.L ? lead.side : null;
      const fresh = lead.done.filter(r => eyes.length === 1 || state.last === null || r.time > state.last + 0.4 * p.pace); lead.done = [];
      for (const rep of fresh) {
        close(time, out); state.reps++; open = { eye: lead, rep, n: state.reps, up: rep.to > 0.5 ? 1 : -1, best: -Infinity, still: time, looks: 0 };
        if (state.last !== null) times.push(rep.time - state.last); state.last = rep.time;
        out.push({ type: 'rep', n: state.reps });
      }
      if (open?.eye.at != null && open.eye.at * open.up > open.best + 0.02) { open.best = open.eye.at * open.up; open.still = time; open.looks = 0; }
      if (open && ++open.looks > 3 && time - open.still > SETTLED) close(time, out, time - open.still < WAIT || open.looks < 6);
      if (!p.counts && ids.length) { held ??= time; if (time - held >= 2) { const { faults } = judge(lead, held); held = time; if (faults.length) { state.marks += MARK.fault; out.push({ type: 'held', faults }); } out.push(...note(faults, time)); } }
      // A repetition, or a remark about half of one, says enough. After speaking up it takes as long again to do so once more.
      if (astray) { if (out.some(e => e.type === 'rep' || e.type === 'short')) astray.reset(); else if (state.view === 'ok' && astray.see(steady, time)) { astray.reset(); spoke = time; out.push({ type: 'lost' }); } }
      const kept = out.filter(e => e.type !== 'short' || !out.some(x => x.type === 'rep')); for (const e of kept) if (e.type === 'short') { state.marks += MARK.half; state.cues[e.id] = (state.cues[e.id] ?? 0) + 1; }
      return kept;
    },
    /** The set is over: enough repetitions, and the last one is on its way back or has come to rest. */
    over(target, time) { return state.reps >= target && (time - state.last > 1.6 || (state.at !== null && Math.abs(state.at - (p.doneAt === 'high' ? 1 : 0)) > 0.55)); },
    /** The set in numbers. `marks` has a letter for every repetition (see MARK), `slower` compares the last third with the first. */
    report() {
      const n = Math.floor(times.length / 3), sum = a => a.reduce((x, y) => x + y, 0) / a.length;
      return { reps: state.reps, clean: state.marks.split(MARK.clean).length - 1, marks: state.marks, secs: times.length ? Math.round(middle(times) * 10) / 10 : null, slower: n >= 2 ? Math.round((sum(times.slice(-n)) / sum(times.slice(0, n)) - 1) * 100) / 100 : null, cues: { ...state.cues } };
    },
  };
}
