// The 3D figure on screen: one live stage that moves between pages, and still pictures from a second, hidden one.
import { useEffect, useRef, useState } from 'preact/hooks';
import { MOVES } from '../data/moves.js';
import { STAND } from '../figure/poses.js';
import { duration, mirror, pose, solve } from '../figure/solve.js';
import { Stage } from '../figure/stage.js';
import { breath } from '../engine/player.js';
import { SKINS } from '../engine/progress.js';
import { app } from './state.js';
import { codeOf, tone } from './theme.js';

const stages = {};
const stage = (name, options) => { if (!(name in stages)) try { stages[name] = new Stage(undefined, options); } catch { stages[name] = null; } return stages[name]; };
export const calm = () => app.device.motion === 'less' || (app.device.motion === 'auto' && matchMedia('(prefers-reduced-motion: reduce)').matches);

/** Is the page around the pictures dark? */
export const night = () => matchMedia('(prefers-color-scheme: dark)').matches;
/** Colours of the figure for the chosen bell. On dark surfaces the dark parts get lighter so they stay visible. */
export function lookFor(bell, dark, skin = app.me?.skin ?? 'one') {
  const { look } = SKINS.find(s => s.id === skin) ?? SKINS[0], colour = c => (c === 'code' ? codeOf(bell ?? app.me?.bell ?? 16) : c === 'pop' || c === 'on-pop' ? tone(c) : c);
  return { kit: tone(dark ? 'kit-dark' : 'kit'), shine: look.shine, bell: dark && look.dark ? look.dark : colour(look.bell), band: colour(look.band) };
}
const flipped = new Map();
const framesOf = (m, side) => { if (side !== 'L') return m.frames; if (!flipped.has(m.id)) flipped.set(m.id, m.frames.map(f => ({ ...f, pose: mirror(f.pose) }))); return flipped.get(m.id); };

/** Movements are shown at about a third of their real speed, so every part can be followed. */
const PACE = 0.35;
const SHARE = 7; // when the processor has to draw and is needed elsewhere, one part in seven of the time goes to the figure
/** The moving demonstration. Drag to look from another side. `frame` holds one position. `clock`: the second to show, for a figure that keeps time with the voice. `sparing`: something else on the page needs the processor. */
export function Demo({ move, side, bell, dark = false, frame = null, playing = true, clock = null, sparing = false, paint = true, turn = 0, zoom, children, class: name = '' }) {
  const box = useRef(), now = useRef({}), [broken, setBroken] = useState(false);
  Object.assign(now.current, { move, side, frame, playing, clock, sparing, turn, zoom });
  useEffect(() => {
    const s = stage('live'); if (!s) { setBroken(true); return; }
    const canvas = s.renderer.domElement, el = box.current, state = now.current;
    el.prepend(canvas); state.time = 0; state.drag ??= 0;
    let run, last = performance.now(), shown = null, cut = 0, next = 0;
    const fit = () => { const { clientWidth: w, clientHeight: h } = el; if (w && h) { s.size(w, h); next = 0; } }; // a new size empties the picture, so it is drawn again at once
    const watch = new ResizeObserver(fit); watch.observe(el); fit();
    const loop = t => {
      run = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (t - last) / 1000), m = MOVES[state.move], frames = framesOf(m, state.side), quiet = calm(); last = t;
      if (canvas.parentNode !== el) return; // another page took over the stage
      if (state.playing && state.clock !== 0) state.time += dt * (m.pace ?? PACE);
      if (state.clock !== null && Math.abs(state.time - state.clock) > 0.2) state.time = state.clock; // it comes ten times a second, the figure is smoother
      let joints;
      if (state.frame !== null || quiet) {
        const i = state.frame ?? (state.clock !== null ? breath({ do: 'work', move: state.move }, state.time)?.frame : null) ?? Math.floor(state.time / 2.2) % frames.length;
        if (shown !== i) { cut = 0; state.from = shown !== null && (shown + 1) % frames.length === i && !quiet ? shown : null; shown = i; }
        cut = Math.min(1, cut + dt / Math.max(0.35, frames[i].d));
        joints = state.from == null ? solve(frames[i].pose) : solve(frames[state.from].pose, frames[i].pose, cut * cut * (3 - 2 * cut));
      } else { shown = null; joints = pose(frames, state.time); }
      const thrifty = state.sparing && s.imitated; if (thrifty && t < next) return;
      const sway = quiet || state.held ? 0 : Math.sin(t / 2600) * 7, base = m.view.angle ?? 60;
      s.view((state.side === 'L' ? -base : base) + state.turn + state.drag + sway, { ...m.view, zoom: state.zoom ?? 1 });
      if (thrifty) next = t + Math.max(100, SHARE * s.timed(joints)); else s.draw(joints);
    };
    run = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(run); watch.disconnect(); if (canvas.parentNode === el) canvas.remove(); };
  }, []);
  useEffect(() => { now.current.time = 0; now.current.drag = 0; }, [move, side]);
  useEffect(() => { const s = stage('live'); if (!s) return; s.figure.look(lookFor(bell, dark)); s.figure.paint(paint ? MOVES[move].muscles : {}, tone('heat')); }, [move, bell, dark, paint, app.me?.skin]);
  const grab = e => { const from = e.clientX, was = now.current.drag, el = e.currentTarget; now.current.held = true; const go = x => { now.current.drag = was - (x.clientX - from) * 0.55; }, end = () => { now.current.held = false; el.removeEventListener('pointermove', go); }; try { el.setPointerCapture(e.pointerId); } catch { /* fine without */ } el.addEventListener('pointermove', go); el.addEventListener('pointerup', end, { once: true }); el.addEventListener('pointercancel', end, { once: true }); };
  return (
    <div class={`demo ${name}`} onPointerDown={grab}><div class="view" ref={box} role="img" aria-label={`Demonstration: ${MOVES[move].name}`} />
      {broken && <p class="demo-off">This device can’t draw the 3D figure. The written steps and the video still work.</p>}
      {children}
    </div>
  );
}
export const length = move => duration(MOVES[move].frames);

// ---- Still pictures ----
const made = new Map(), line = []; let busy = false;
function work() {
  const job = line.shift(); if (!job) { busy = false; return; }
  busy = true;
  if (job.wanted()) job.done(picture(job.key, job.what));
  setTimeout(work, 0);
}
function picture(key, { joints, view, angle, levels, colour, look, w, h, floor = true }) {
  if (made.has(key)) return made.get(key);
  const s = stage('still', { keep: true }); if (!s) return null;
  s.floor.visible = floor; s.size(w * 1.7, h * 1.7, 1); s.figure.look(look); s.figure.paint(colour ?? levels ?? {}, tone('heat')); s.view(angle, view); s.draw(joints());
  const c = document.createElement('canvas'), from = s.renderer.domElement, [x, y, size] = frameOf(from, w / h); c.width = w; c.height = h; c.getContext('2d').drawImage(from, x, y, size, (size * h) / w, 0, 0, w, h);
  made.set(key, c); if (made.size > 220) made.delete(made.keys().next().value);
  return c;
}
/** Cuts the empty space around the figure: [left, top, width] of the part to keep. The see-through shadow does not count. */
function frameOf(canvas, ratio) {
  const { width: w, height: h } = canvas, small = document.createElement('canvas'), n = 96, m = Math.round((n * h) / w); small.width = n; small.height = m;
  const g = small.getContext('2d', { willReadFrequently: true }); g.drawImage(canvas, 0, 0, n, m);
  const { data } = g.getImageData(0, 0, n, m); let [l, r, t, b] = [n, 0, m, 0];
  for (let i = 0; i < n * m; i++) if (data[i * 4 + 3] > 200) { const x = i % n, y = Math.floor(i / n); l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1); }
  if (l > r) return [0, 0, w];
  const k = w / n, size = Math.min(w, Math.max(r - l, (b - t) * ratio) * k * 1.12);
  return [((l + r) / 2) * k - size / 2, ((t + b) / 2) * k - size / ratio / 2, size];
}
function Picture({ id, what, label, class: name = '' }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current; let alive = true;
    const show = c => { if (!alive || !c) return; const g = el.getContext('2d'); el.width = c.width; el.height = c.height; g.drawImage(c, 0, 0); el.classList.add('on'); };
    if (made.has(id)) { show(made.get(id)); return () => { alive = false; }; }
    const see = new IntersectionObserver(e => { if (!e.some(x => x.isIntersecting)) return; see.disconnect(); line.push({ key: id, what: what(), wanted: () => alive, done: show }); if (!busy) work(); }, { rootMargin: '300px' });
    see.observe(el);
    return () => { alive = false; see.disconnect(); };
  }, [id]);
  return <canvas ref={ref} class={`still ${name}`} width={what().w} height={what().h} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' })} />;
}
/** A movement at its most telling moment. */
export function Still({ move, side, bell, dark = night(), frame, class: name, label }) {
  const m = Object.hasOwn(MOVES, move) ? MOVES[move] : null;
  if (!m) return null;
  const b = bell ?? app.me?.bell ?? 16, skin = app.me?.skin ?? 'one', i = frame ?? m.cover, base = m.view.angle ?? 60;
  return <Picture id={`${move}|${side ?? ''}|${i}|${codeOf(b)}|${dark}|${skin}`} class={name} label={label} what={() => ({ joints: () => solve(framesOf(m, side)[i].pose), view: m.view, angle: side === 'L' ? -base : base, levels: m.muscles, look: lookFor(b, dark), w: 300, h: 300 })} />;
}
/** The standing body with coloured muscles. `colour(muscle)` gives the colour; `tag` must change when the colours do. */
export function BodyMap({ colour, levels, tag, angle = 0, dark = night(), label, class: name }) {
  return <Picture id={`body|${angle}|${dark}|${tag}`} class={name} label={label} what={() => ({ joints: () => solve({ ...STAND, bell: undefined, hands: { R: { el: 4, ab: 16, ext: 0.97 }, L: { el: 4, ab: 16, ext: 0.97 } } }), view: { box: [0, 1.78, 0.34] }, angle, colour, levels, look: lookFor(16, dark, 'one'), w: 300, h: 560, floor: false })} />;
}
