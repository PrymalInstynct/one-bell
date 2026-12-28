// The camera on a page: the mirror with the lines of the body in it, and the coach for the movement at hand.
import { useEffect, useRef, useState } from 'preact/hooks';
import { LINK } from '../engine/chain.js';
import { MARK, coach, sight, watches } from '../eye/coach.js';
import { watch, why } from '../eye/camera.js';
import { CHECKS } from '../eye/form.js';
import { BLIND, HINT, lost, short, turnTo, voiceLine } from '../voice/lines.js';
import { buzz, play as sound, speak } from './sound.js';
import { app } from './state.js';
import { fit } from './text.js';
import { tone } from './theme.js';
import { Icon } from './ui.jsx';

const LINES = [[11, 13, 15], [12, 14, 16], [11, 12, 24, 23, 11], [23, 25, 27, 29, 31, 27], [24, 26, 28, 30, 32, 28]];
/** Where the model keeps the parts that a check can point at: right, left. */
const AT = { shoulder: [12, 11], elbow: [14, 13], wrist: [16, 15], hip: [24, 23], knee: [26, 25], ankle: [28, 27] };
const BONES = [['shoulder', 'elbow'], ['elbow', 'wrist'], ['shoulder', 'hip'], ['hip', 'knee'], ['knee', 'ankle']];
/** Draws the body over the picture, green after a clean repetition, and what went wrong in heavy lines. Parts that are out of sight stay out. */
function draw(canvas, video, flat, now) {
  if (!canvas) return; const { videoWidth: w, videoHeight: h } = video, g = canvas.getContext('2d');
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } else g.clearRect(0, 0, w, h);
  if (!flat) return;
  const v = now?.verdict, thin = Math.max(3, Math.min(w, h) / 90), stroke = (a, b) => { if (Math.min(flat[a][3], flat[b][3]) < 0.5) return; g.beginPath(); g.moveTo(flat[a][0] * w, flat[a][1] * h); g.lineTo(flat[b][0] * w, flat[b][1] * h); g.stroke(); };
  g.lineWidth = thin; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = tone(v?.kind === 'clean' ? 'good' : 'pop'); for (const line of LINES) for (let i = 1; i < line.length; i++) stroke(line[i - 1], line[i]);
  if (!v?.ids.length) return;
  g.lineWidth = thin * 2.6; g.strokeStyle = g.fillStyle = tone('heat');
  for (const id of v.ids) {
    const { mark } = CHECKS[id], sides = mark.includes('wrist') && v.side ? [v.side === 'R' ? 0 : 1] : [0, 1];
    for (const i of sides) { for (const [a, b] of BONES) if (mark.includes(a) && mark.includes(b)) stroke(AT[a][i], AT[b][i]); for (const p of mark) { const [x, y, , seen] = flat[AT[p][i]]; if (seen < 0.5) continue; g.beginPath(); g.arc(x * w, y * h, thin * 2.6, 0, 7); g.fill(); } }
    if (mark.length === 1) stroke(...AT[mark[0]]);
  }
}

/**
 * Runs the camera while `on`. Every look goes to `onLook({ body, time })`. The verdict of `now` (see useCoach) colours the lines.
 * Returns { status: 'off' | 'opening' | 'on' | 'failed', error, video, canvas }; give it to a <Mirror>.
 */
export function useEye(on, onLook, now) {
  const video = useRef(), canvas = useRef(), call = useRef(onLook), [state, setState] = useState({ status: on ? 'opening' : 'off' });
  call.current = onLook;
  useEffect(() => {
    if (!on) { setState({ status: 'off' }); return; }
    let eye = null, gone = false; const fail = e => { console.warn(e); if (!gone) setState({ status: 'failed', error: why(e) }); };
    setState({ status: 'opening' });
    watch(video.current, { lens: app.device.lens, onLook: look => { if (gone || !canvas.current) return; draw(canvas.current, video.current, look.flat, now); canvas.current.dataset.speed = `${look.chip} ${Math.round(look.ms)} ms`; call.current(look); }, onFail: fail })
      .then(x => { if (gone) return x.stop(); eye = x; setState({ status: 'on' }); }, fail);
    return () => { gone = true; eye?.stop(); };
  }, [on, app.device.lens]);
  return { ...state, video, canvas };
}
/** The picture with the lines. The box takes the shape of the picture, also when a phone is turned, so nothing is cut off. */
export function Mirror({ eye, class: name = '' }) {
  const [shape, setShape] = useState(null), fitTo = ({ currentTarget: v }) => { if (v.videoWidth) setShape(v.videoWidth / v.videoHeight); };
  return <div class={`mirror ${name}`} data-status={eye.status} data-tall={shape ? shape < 1 : undefined} style={shape ? { '--shape': shape } : undefined} role="img" aria-label="You, seen by the camera"><video ref={eye.video} muted playsInline onLoadedMetadata={fitTo} onResize={fitTo} /><canvas ref={eye.canvas} /></div>;
}

const LIFE = { clean: 1.6, fault: 3, half: 3, lost: 4, unsure: 2.2 }; // seconds a verdict stays, unless the next one comes first
/**
 * Coaches one set after another. `follow({ key, move, side }, look)` takes one look; a new `key` starts a new set.
 * It returns the events of the look, and `now` holds the set: { coach, sight, hint, remark, verdict: { key, kind, ids, side } }.
 */
export function useCoach() {
  const now = useRef({ key: null, coach: null, sight: 'none', remark: null, lost: null, blind: 0, verdict: null, shown: 0 });
  const follow = (set, { body, time }) => {
    const n = now.current; n.sight = body ? sight(body, set.move) : 'none';
    if (n.key !== set.key) Object.assign(n, { key: set.key, coach: set.active && watches(set.move) ? coach(set.move, set.side) : null, remark: null, lost: null, blind: 0 });
    // One bad look means nothing: only say so when it lasts.
    if (n.sight === 'ok') n.lost = null; else n.lost ??= time;
    n.hint = n.lost !== null && time - n.lost > 1.5 ? HINT[n.sight] : null;
    if (n.remark && time - n.remark.time > 5) n.remark = null;
    if (n.verdict && time - n.verdict.time > LIFE[n.verdict.kind]) n.verdict = null;
    const events = n.coach?.see(body, time) ?? [], show = (kind, ids, text) => { n.verdict = { key: ++n.shown, kind, ids: ids.slice(0, 2), side: n.coach.state.side, time }; n.remark = text ? { text, time } : null; };
    for (const e of [...events]) {
      if (e.type === 'cue') n.remark = { text: e.say, time };
      if (e.type === 'short') show('half', [e.id], `Not counted. ${CHECKS[e.id].say}`);
      if (e.type === 'held') show('fault', e.faults, CHECKS[e.faults[0]].say);
      if (e.type === 'lost') { e.say = lost(set.move); show('lost', [], 'That doesn’t match the exercise. Watch the figure.'); }
      if (e.type !== 'judged') continue;
      show(e.verdict, e.faults, e.faults.length ? CHECKS[e.faults[0]].say : null); n.blind = e.verdict === 'unsure' ? n.blind + 1 : 0;
      // Twice in a row is no accident: say what would help.
      if (n.blind > 0) { const help = e.turn ? turnTo(set.move) : BLIND; n.remark = { text: help, time }; if (n.blind === 2) events.push({ type: 'cue', id: null, say: help }); }
    }
    return events;
  };
  return { now: now.current, follow, reset: () => { now.current.key = null; } };
}
/** Sound and voice for what the coach saw. A chain only sounds here: spoken, it would drown the next numbers, so the player says it in the rest. `run` is the number of clean repetitions in a row by now, `last` the one that needs no number because the set is over. */
export function answer(events, run, last = Infinity) {
  for (const e of events) {
    if (e.type === 'rep') { sound('rep'); if (e.n < last) speak(voiceLine(app.device.voiceDetail, 'rep', String(e.n)), { wait: true, varied: true }); }
    if (e.type === 'judged' && e.verdict === 'clean') sound('clean', run);
    if (e.type === 'judged' && e.verdict === 'fault' || e.type === 'held' || e.type === 'short' || e.type === 'lost') { sound('miss'); buzz(90); }
    if (e.type === 'short') speak(short(e.id), { wait: true });
    if (e.type === 'cue' || e.type === 'lost') speak(e.say);
  }
}

const ARROW = { down: 'down', up: 'up', out: 'wide' };
/** The verdict on the last repetition, to be read from across the room: a word, a sign and the edge of the whole screen. It covers the heading it is put in, never the picture or the figure: those show what to correct. The line of text below says the same to a screen reader. */
export const Verdict = ({ now: { verdict: v }, gain = 0 }) => v && (
  <div key={v.key} class="verdict" data-kind={v.kind} aria-hidden="true"><i class="glow" />
    {v.ids.length ? v.ids.map((id, i) => <p key={id} style={fit(CHECKS[id].word)}>{i === 0 && <Icon name={ARROW[CHECKS[id].way] ?? 'close'} />}<b>{CHECKS[id].word}</b></p>) : v.kind === 'clean' ? <p style={fit('Clean')}><Icon name="check" /><b>Clean</b></p> : v.kind === 'lost' ? <p style={fit('Watch the figure')}><Icon name="close" /><b>Watch the figure</b></p> : <p style={fit('Can’t tell')}><b>Can’t tell</b></p>}
    {gain > 0 && <span class="gain">+{gain} points</span>}</div>
);
const NAMES = { [MARK.clean]: 'clean', [MARK.fault]: 'fault', [MARK.unsure]: 'unsure', [MARK.half]: 'half' };
/** One mark for each repetition of the set, with room for those to come. */
export function Marks({ marks, target = 0 }) {
  const all = [...marks].slice(-40), done = all.filter(m => m !== MARK.half).length, clean = all.filter(m => m === MARK.clean).length;
  return <div class="marks" role="img" aria-label={`${clean} of ${done} clean`}>{all.map((m, i) => <i key={i} data-kind={NAMES[m]} />)}{Array.from({ length: Math.max(0, Math.min(40, target) - done) }, (_, i) => <i key={`o${i}`} />)}</div>;
}
/** Clean repetitions in a row, from the second one on. */
export const Chain = ({ run }) => run > 1 && <p key={run} class="chain" data-hot={run >= LINK} aria-hidden="true"><b>{run}</b><span>in a row</span></p>;
