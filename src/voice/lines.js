// Everything the coach can say. The voices are recorded ahead of time (scripts/voice.py), so a sentence that is not in `lines` has no recording.
import { MOVES } from '../data/moves.js';
import { LINK } from '../engine/chain.js';
import { FORMATS, TESTS } from '../engine/formats.js';
import { breath, direct, limit, upcoming } from '../engine/player.js';
import { spot, watches } from '../eye/coach.js';
import { CHECKS } from '../eye/form.js';
import { count, sideName } from '../app/text.js';

/** Choose spoken coaching without changing signals or essential instructions. Unknown settings behave like Standard. */
export function voiceLine(detail, kind, text, extra = '') {
  const level = ['minimal', 'standard', 'detailed'].includes(detail) ? detail : 'standard';
  if (level === 'minimal' && ['guidance', 'rep', 'streak', 'half'].includes(kind)) return '';
  if (level !== 'detailed' || !extra) return text;
  return text ? `${text}${/[.!?]$/.test(text.trim()) ? ' ' : '. '}${extra}` : extra;
}

export function previewLine(detail) {
  const [first, second] = MOVES.swing.say;
  return [MOVES.swing.name, '8 reps', voiceLine(detail, 'guidance', first, second)].filter(Boolean).join('. ');
}

export const HELLO = 'Hello. Hips back, long spine.';
export const HINT = { none: 'Step in front of the camera', part: 'Step back until I can see you from head to feet' };
export const BLIND = 'I can’t see enough to judge your form';
export const turnTo = move => `${spot(move)}, so I can judge your form`;
export const short = id => (id === 'depth' ? 'All the way down' : CHECKS[id].say);
/** For someone who does something else. The cue of the movement comes after it. */
const LOST = ['That doesn’t match the exercise', 'Watch the figure'];
export const lost = move => `${LOST.join('. ')}. ${MOVES[move].say[0] ?? ''}`.trim();
export const inARow = run => (run === LINK ? 'Looking good, five in a row' : `${run} in a row`);

const named = (move, side) => `${MOVES[move].name}${side ? `, ${sideName(side, MOVES[move]).toLowerCase()}` : ''}`;
const spoken = s => {
  if (!s) return '';
  const amount = s.reps ? count(s.reps, 'rep') : s.seconds && !s.count && !MOVES[s.move].phases ? count(s.seconds, 'second') : '';
  return `${named(s.move, s.side)}.${amount ? ` ${amount}.` : ''}`;
};
/** The step that a pause leads to, or the one that runs. */
export const ahead = now => { const at = now.list[now.i]; return at.do === 'work' && !now.resting ? at : upcoming(now); };
/** What the voice says about an event of the player, or nothing. `where` tells how to stand for the camera. */
export function announce(event, now, blocks, where = '') {
  const at = now.list[now.i], next = ahead(now);
  if (event === 'resume') {
    if (at.do !== 'work' || now.resting) return next ? `Next: ${spoken(next)}` : 'Rest.';
    if (at.seconds && !at.count) return breath(at, now.t)?.say ?? spoken({ ...at, seconds: Math.max(1, Math.ceil(at.seconds - now.t)) });
    return spoken(at);
  }
  if (event === 'go' && direct(now)) return spoken(at);
  if (event === 'go' || event === 'breath') { const b = breath(at, now.t); return !b ? '' : b.n === 1 ? b.say : String(b.n); }
  if (event === 'ready') return `${now.i === 0 || at.gap ? 'Get ready' : blocks[at.block].name}. ${spoken(next)} ${where}`;
  if (event === 'rest') return next ? `Rest. Next: ${spoken(next)} ${where}` : 'Rest.';
  if (event === 'half') return MOVES[at.move].say[1] ?? 'Halfway';
  if (event === 'minute' && blocks[at.block]?.test === 'pushup-2') return '1 minute to go. Switch hands.';
  if (event === 'minute') return `${count(Math.round((limit(at) - now.t) / 60), 'minute')} to go`;
  if (event === 'end') return 'That’s it';
  if (event === 'cap') return 'Time! Well done.';
  return '';
}

const upTo = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));
/** The rests people can pick, in seconds. */
export const SECONDS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 120, 150, 180, 240, 300];
/** Names of the parts of a workout that no format or movement has as its own name. */
const PARTS = ['Warm-up', 'Stretch', 'Pair A', 'Pair B', 'Trio B', 'Swings', 'Alternate', 'Flow', 'Ladders'];
/** Every sentence to record. */
export const lines = () => [...new Set([
  HELLO, 'Switch hands', 'Paused', 'in a row', 'hundred', ...[70, 80, 90].map(String), ...upTo(60, n => count(n, 'second')), 'Get ready', 'Rest', 'Halfway', 'Time! Well done', ...Object.values(HINT), BLIND, ...LOST, 'That’s it',
  ...Object.values(MOVES).flatMap(m => [null, ...(m.sides === 2 ? ['L', 'R'] : [])].flatMap(side => [named(m.id, side), `Next: ${named(m.id, side)}`])),
  ...Object.values(MOVES).flatMap(m => m.say),
  ...Object.keys(CHECKS).flatMap(id => [CHECKS[id].say, short(id)]),
  ...Object.keys(MOVES).filter(watches).flatMap(id => [spot(id), turnTo(id)]),
  ...PARTS, ...Object.values(FORMATS).map(f => f.name), ...Object.values(TESTS).map(t => t.name),
  ...SECONDS.flatMap(off => [`20 on, ${off} off`, `30 seconds on, ${off} off`, `40 seconds on, ${off} off`]),
  ...upTo(60, n => count(n, 'rep')), ...upTo(60, String), ...upTo(20, n => inARow(n * LINK)), ...upTo(10, n => `${count(n, 'minute')} to go`),
].map(clean))];

/** A sentence as the recordings name it. */
export function clean(text) { return text.trim().replace(/\.$/, ''); }
/** Which recordings make up this text: one for all of it, or one for each sentence. Null when one is missing. */
export function cut(text, has) {
  if (!text.trim()) return null;
  // Long camera sets can exceed the individually recorded numbers and streaks.
  const match = /^(\d{2,3})( in a row)?$/.exec(clean(text));
  if (match && !has(clean(text))) {
    const n = Number(match[1]), rest = n % 100;
    const parts = [...(n >= 100 ? [String(Math.floor(n / 100)), 'hundred'] : []),
      ...(rest > 60 && rest % 10 ? [String(rest - rest % 10), String(rest % 10)] : rest ? [String(rest)] : []),
      ...(match[2] ? ['in a row'] : [])];
    return parts.length && parts.every(has) ? parts : null;
  }
  // Keep punctuation inside a recorded phrase such as “Time! Well done”.
  const sentences = text.trim().split(/(?<=[.!?])\s+/).filter(Boolean), memo = new Map();
  const find = i => {
    if (i === sentences.length) return [];
    if (memo.has(i)) return memo.get(i);
    for (let end = sentences.length; end > i; end--) {
      const line = clean(sentences.slice(i, end).join(' '));
      if (has(line)) { const rest = find(end); if (rest) { const result = [line, ...rest]; memo.set(i, result); return result; } }
    }
    memo.set(i, null); return null;
  };
  return find(0);
}
/** Opens a file of recordings: the length of the list, the list ({ sentence: [start, length] }), then the MP3s one after another. */
export function unpack(buffer) {
  const size = new DataView(buffer).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))), from = 4 + size;
  return { list, has: line => Object.hasOwn(list, line), clip: line => buffer.slice(from + list[line][0], from + list[line][0] + list[line][1]) };
}
