// Small shared pieces.
import { useEffect, useRef, useState } from 'preact/hooks';
import { RESTS } from '../engine/formats.js';
import { SECONDS } from '../voice/lines.js';
import { onVoices } from './sound.js';
import { useApp } from './state.js';
import { pause, routeOf } from './text.js';

export const path = () => routeOf(location.hash);
export const go = to => { location.hash = `#/${to}`; };
export function useRoute() {
  const [, redraw] = useState(0);
  useEffect(() => { const f = () => redraw(n => n + 1); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return path();
}

export const VOICE_DETAILS = [{ id: 'minimal', name: 'Minimal' }, { id: 'standard', name: 'Standard' }, { id: 'detailed', name: 'Detailed' }];

const ICONS = {
  focus: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
  shrink: 'M9 3v6H3M15 3v6h6M21 15h-6v6M9 21v-6H3',
  compare: 'M3 4h18v16H3zM12 4v16',
  down: 'M12 4v16M5 13l7 7 7-7', up: 'M12 20V4M5 11l7-7 7 7', wide: 'M3 12h18M7 7.500 2.500 12 7 16.500M17 7.500l4.500 4.500-4.500 4.500',
  camera: 'M3.5 7.500h3.200L8.500 5h7l1.800 2.500h3.200v11.500h-17zM12 16.200a3.400 3.400 0 1 0 0-6.800 3.400 3.400 0 0 0 0 6.800Z', blind: 'M3.500 3.500l17 17M8 5.700 8.500 5h7l1.800 2.500h3.200v10M17.500 19h-14V7.500h2M9.400 10.600a3.400 3.400 0 0 0 4.800 4.800',
  bell: 'M8.2 9.6C6.7 10.8 5.8 12.6 5.8 14.6a6.2 6.2 0 0 0 3 5.4h6.4a6.2 6.2 0 0 0 3-5.4c0-2-.9-3.8-2.4-5M8.2 9.6 7.6 5.4C7.5 4.2 8.3 3.4 9.4 3.4h5.2c1.1 0 1.9.8 1.8 2l-.6 4.2M8.2 9.6a6.3 6.3 0 0 1 7.6 0',
  moves: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', body: 'M12 7.2a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8ZM5 10.5c4.5-1.6 9.500-1.600 14 0M9 9.600v5.900L8 21.500M15 9.600v5.900l1 6M9 15.500h6',
  chart: 'M5 20v-7M12 20V4M19 20v-11', play: 'M8 5.200v13.600L19 12z', pause: 'M8 5v14M16 5v14', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', check: 'M5 12.500l4.500 4.500L19 7.500', close: 'M6 6l12 12M18 6 6 18',
  swap: 'M4 8h14l-3.500-3.500M20 16H6l3.500 3.500', deal: 'M4 7.500 13 4l4 10.500L8 18zM17 8.500l3 .800-3 11-6.500-1.800', heart: 'M12 20C6 15.500 4 12.500 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300c0 3.200-2 6.200-8 10.700Z', sound: 'M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11', mute: 'M4 9.500v5h3.500L12 19V5L7.500 9.500zM16.500 9.500l5 5M21.500 9.500l-5 5',
  gear: 'M10.2 5.4L10.3 2.5L13.7 2.5L13.8 5.4L15.4 6.0L17.5 4.1L19.9 6.5L18.0 8.6L18.6 10.2L21.5 10.3L21.5 13.7L18.6 13.8L18.0 15.4L19.9 17.5L17.5 19.9L15.4 18.0L13.8 18.6L13.7 21.5L10.3 21.5L10.2 18.6L8.6 18.0L6.5 19.9L4.1 17.5L6.0 15.4L5.4 13.8L2.5 13.7L2.5 10.3L5.4 10.2L6.0 8.6L4.1 6.5L6.5 4.1L8.6 6.0ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  timer: 'M12 21a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15ZM12 9.500v4l2.500 1.500M9.500 3h5',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', info: 'M12 11v6M12 7.500v.1M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', out: 'M14 5h5v5M19 5l-8 8M10 6H5v13h13v-5',
};
/** Says so when there is nothing to speak with: the voice then fails without a word. */
export function Voiceless() {
  const app = useApp(), [able, setAble] = useState(true); useEffect(() => onVoices(setAble), []);
  return app.device.voice && !able && <p class="soft voiceless"><Icon name="mute" /><span>My voice did not load and this browser has none of its own, so you only get to read what I say. Check the connection, then open the app again.</span></p>;
}
export const Icon = ({ name, fill }) => <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d={ICONS[name]} /></svg>;

/** A row of choices. `value` may be an array when several can be on. */
export function Chips({ label, options, value, onPick, class: name = '', big }) {
  const on = id => (Array.isArray(value) ? value.includes(id) : value === id);
  return <div class={`chips ${big ? 'big' : ''} ${name}`} role="group" aria-label={label}>{options.map(o => <button key={o.id} type="button" class="chip" aria-pressed={on(o.id)} onClick={() => onPick(o.id)}><span>{o.name}</span>{o.line && <small>{o.line}</small>}</button>)}</div>;
}
export const toggle = (list, id) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
export const Meter = ({ value, label, class: name = '' }) => <div class={`meter ${name}`} role="meter" aria-label={label} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(value * 100)}><i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} /></div>;
export const Switch = ({ label, line, on, onChange }) => <label class="switch"><span><b>{label}</b>{line && <small>{line}</small>}</span><input type="checkbox" role="switch" checked={on} onChange={e => onChange(e.currentTarget.checked)} /><i /></label>;

/** One list per kind of rest. `value` has seconds, or null for automatic. `auto` says what automatic means here, as [shortest, longest], and `lines` when a rest comes. `none` is the word for automatic. */
export function Rests({ kinds, value = {}, auto = {}, lines = {}, none = 'Auto', onPick }) {
  const usual = ([lo, hi]) => (lo === hi ? pause(lo).toLowerCase() : `${lo} to ${pause(hi)}`);
  return <div class="rests">{kinds.map(k => { const now = value[k] ?? null, all = [...new Set([...SECONDS, ...(now === null ? [] : [now])])].sort((a, b) => a - b);
    return <label key={k}><span><b>{RESTS[k].name}</b><small>{lines[k] ?? RESTS[k].line}</small></span>
      <select value={now ?? 'auto'} onChange={e => onPick(k, e.currentTarget.value === 'auto' ? null : Number(e.currentTarget.value))}><option value="auto">{none}{auto[k] && ` (${usual(auto[k])})`}</option>{all.map(s => <option key={s} value={s}>{pause(s)}</option>)}</select></label>; })}</div>;
}

/** A dialog that closes on Escape, on its button and on a tap outside. */
export function Sheet({ title, onClose, children }) {
  const ref = useRef();
  useEffect(() => { ref.current.showModal(); }, []);
  return <dialog ref={ref} class="sheet" aria-label={title} onClose={onClose} onClick={e => { if (e.target === ref.current) ref.current.close(); }}><div><header><h2>{title}</h2><button type="button" class="round" aria-label="Close" onClick={() => ref.current.close()}><Icon name="close" /></button></header>{children}</div></dialog>;
}
export const Back = ({ to, children = 'Back' }) => <a class="back" href={`#/${to}`}><Icon name="back" />{children}</a>;
