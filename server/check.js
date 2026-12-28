// Checks what browsers send before it is stored. Unknown fields are dropped.
export class Bad extends Error {}
const fail = what => { throw new Bad(what); };
const text = (x, name, max, min = 0, multiline = false) => {
  if (typeof x !== 'string' || x.trim().length < min || x.length > max) fail(`${name} must be text of ${min} to ${max} characters`);
  if ((multiline ? /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/ : /[\x00-\x1f\x7f]/).test(x)) fail(`${name} has unsupported characters`);
  return x.trim();
};
const number = (x, name, lo, hi) => (typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi ? x : fail(`${name} must be a number from ${lo} to ${hi}`));
const integer = (x, name, lo, hi) => (Number.isInteger(number(x, name, lo, hi)) ? x : fail(`${name} must be a whole number from ${lo} to ${hi}`));
const oneOf = (x, name, list) => (list.includes(x) ? x : fail(`${name} must be one of ${list.join(', ')}`));
const many = (x, name, max, each) => (Array.isArray(x) && x.length <= max ? x.map(each) : fail(`${name} must be a list of at most ${max}`));
const maybe = (x, check) => (x === undefined || x === null ? undefined : check(x));
// Reason: reject Object.prototype property names so stored slugs cannot collide with prototype lookups.
const slug = name => x => (typeof x === 'string' && /^[a-z0-9:-]{1,40}$/.test(x) && !(x in Object.prototype) ? x : fail(`${name} must be a short name`));
const object = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : fail('Send a JSON object'));
export const isId = id => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);

export const checkProfile = p => {
  object(p);
  const bells = many(p.bells, 'bells', 24, b => number(b, 'bell', 1, 100));
  if (!bells.length) fail('bells needs at least one weight');
  return {
    name: text(p.name, 'name', 30, 1), level: oneOf(p.level, 'level', ['new', 'some', 'solid', 'expert']), goal: oneOf(p.goal, 'goal', ['balance', 'strength', 'fitness', 'muscle']),
    bells, bell: bells.includes(p.bell) ? p.bell : bells[0], minutes: integer(p.minutes, 'minutes', 5, 90), days: integer(p.days, 'days', 1, 7),
    avoid: many(p.avoid ?? [], 'avoid', 10, slug('avoid')), knows: many(p.knows ?? [], 'knows', 100, slug('knows')), hidden: many(p.hidden ?? [], 'hidden', 100, slug('hidden')), liked: many(p.liked ?? [], 'liked', 100, slug('liked')),
    rest: maybe(p.rest, r => Object.fromEntries(['exercise', 'set', 'round'].map(k => [k, maybe(object(r)[k], x => number(x, `rest ${k}`, 0, 600))]))),
    skin: slug('skin')(p.skin ?? 'one'), unit: oneOf(p.unit ?? 'lb', 'unit', ['lb', 'kg']), created: number(p.created ?? Date.now(), 'created', 0, 1e14),
  };
};
export const checkSession = s => {
  object(s);
  return {
    ended: number(s.ended, 'ended', 1.5e12, Date.now() + 864e5), seconds: number(s.seconds, 'seconds', 1, 6 * 3600), bell: number(s.bell, 'bell', 0, 100), format: slug('format')(s.format), title: text(s.title ?? '', 'title', 80),
    feel: oneOf(s.feel, 'feel', ['easy', 'good', 'hard']), warmed: s.warmed === true, stretched: s.stretched === true, score: maybe(s.score, x => number(x, 'score', 0, 5000)), seed: maybe(s.seed, x => text(x, 'seed', 80)), minutes: maybe(s.minutes, x => integer(x, 'minutes', 1, 90)),
    picks: many(s.picks ?? [], 'picks', 30, slug('picks')), note: maybe(s.note, x => text(x, 'note', 500, 0, true)),
    items: many(s.items ?? [], 'items', 60, i => ({ move: slug('move')(object(i).move), sets: number(i.sets ?? 0, 'sets', 0, 100), reps: integer(i.reps ?? 0, 'reps', 0, 5000), seconds: number(i.seconds ?? 0, 'seconds', 0, 7200) })),
    chains: maybe(s.chains, l => many(l, 'chains', 200, n => integer(n, 'chain', 5, 5000))),
    // What the camera saw: numbers only, a picture never comes here.
    seen: maybe(s.seen, l => many(l, 'seen', 30, i => {
      object(i);
      const reps = integer(i.reps, 'reps', 0, 5000), clean = integer(i.clean, 'clean', 0, reps), unsure = maybe(i.unsure, x => integer(x, 'unsure', 0, reps - clean));
      return { move: slug('move')(i.move), reps, clean, unsure, secs: maybe(i.secs, x => number(x, 'secs', 0, 600)), cues: Object.fromEntries(many(Object.entries(object(i.cues ?? {})), 'cues', 20, ([id, n]) => [slug('cue')(id), integer(n, 'cue', 0, 5000)])) };
    })),
  };
};
