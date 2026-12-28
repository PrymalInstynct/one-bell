// Beeps, the bell, the voice, vibration, and keeping the screen on.
import heartSlow from '../voice/heart-slow.bin?url';
import heart from '../voice/heart.bin?url';
import { cut, unpack, vary } from '../voice/lines.js';
import michaelSlow from '../voice/michael-slow.bin?url';
import michael from '../voice/michael.bin?url';
import { app } from './state.js';

let audio, lock, wanted = false, requesting = false, wakeTurn = 0;
/** Browsers only allow sound after a tap: call this from one. */
export function unlock() {
  try { audio ??= new AudioContext(); if (audio.state === 'suspended') audio.resume().catch(() => {}); } catch { /* no sound on this device */ }
}
const tone = (freq, at, length, gain = 0.2, type = 'sine') => {
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
  o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + length + 0.05);
};
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19]; // semitones
const SOUNDS = {
  count: () => tone(660, 0, 0.09, 0.16, 'triangle'),
  go: () => { tone(990, 0, 0.3, 0.22, 'triangle'); tone(1485, 0, 0.25, 0.08); },
  rep: () => tone(1040, 0, 0.06, 0.1, 'triangle'),
  /** Climbs with the chain, up to an octave and a half. */
  clean: (run = 1) => { const f = 523 * 2 ** (SCALE[Math.min(SCALE.length, Math.max(1, run)) - 1] / 12); tone(f * 2, 0, 0.22, 0.14, 'triangle'); tone(f * 3, 0.05, 0.3, 0.07); if (run % 5 === 0) [1, 1.26, 1.5, 2].forEach((k, i) => tone(f * 2 * k, 0.08 + i * 0.07, 0.3, 0.12, 'triangle')); },
  miss: () => { tone(150, 0, 0.28, 0.3, 'square'); tone(98, 0.06, 0.34, 0.3, 'triangle'); },
  rest: () => { tone(520, 0, 0.16, 0.16, 'triangle'); tone(390, 0.13, 0.26, 0.16, 'triangle'); },
  /** A new part of the workout: struck iron and a climb, unlike anything that comes in the middle of one. */
  section: () => { SOUNDS.bell(); [392, 523, 659, 784].forEach((f, i) => tone(f, 0.25 + i * 0.16, 0.4, 0.14, 'triangle')); },
  /** Struck iron: partials that do not line up, fading at different speeds. */
  bell: () => [[1, 2.6, 0.2], [2.02, 1.7, 0.12], [2.74, 1.3, 0.1], [3.76, 0.9, 0.07], [5.4, 0.45, 0.05]].forEach(([k, len, g]) => tone(311 * k, 0, len, g)),
  deal: () => [0, 0.07, 0.14].forEach((t, i) => tone(300 + i * 90, t, 0.05, 0.05, 'square')),
};
export function play(name, ...more) { if (app.device.beeps && audio?.state === 'running') SOUNDS[name](...more); }
export function buzz(pattern) { if (app.device.buzz) try { navigator.vibrate?.(pattern); } catch { /* not allowed */ } }
const VOICES = { heart: [heart, heartSlow], michael: [michael, michaelSlow] }, packs = {};
/** Loads the recordings of the chosen voice. They stay in memory, so a workout goes on talking without a connection. */
function recordings() {
  const url = (Object.hasOwn(VOICES, app.device.speaker) ? VOICES[app.device.speaker] : VOICES.heart)[app.device.slow ? 1 : 0];
  return packs[url] ??= fetch(url).then(r => { if (!r.ok) throw new Error(`Error ${r.status}`); return r.arrayBuffer(); }).then(unpack).catch(e => { delete packs[url]; throw e; });
}
/** Fetches the voice ahead of time, so the first sentence doesn't have to wait for it. */
export const warmVoice = () => { if (app.device.voice) recordings().catch(() => {}); };
const running = async () => { unlock(); if (audio.state !== 'running') await audio.resume(); };
/** The sound of a text, sentence by sentence. Null when it can't be played: no recording, no connection, or no tap yet. */
const recorded = async (text, varied) => {
  const late = new Promise(ok => setTimeout(ok, 2500, null));
  const find = async () => { const [pack] = await Promise.all([recordings(), running()]), parts = cut(text, pack.has); return parts && Promise.all(parts.map(p => audio.decodeAudioData(pack.clip(varied ? vary(p, pack.has) : p)))); };
  try { return await Promise.race([find(), late]); } catch { return null; }
};
let turn = 0, busy = false, playing = [];
export const hush = () => { turn++; busy = false; for (const s of playing) { try { s.stop(); } catch { /* already stopped */ } } playing = []; try { speechSynthesis.cancel(); } catch { /* no voice */ } };
/** The voice of the browser, for what has no recording. */
function improvise(text) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = app.device.slow ? 0.85 : 1;
  const voice = speechSynthesis.getVoices().filter(v => v.lang.startsWith('en') && v.localService); u.voice = voice.find(v => /samantha|aria|jenny|google us/i.test(v.name)) ?? voice.find(v => v.lang === 'en-US') ?? null;
  speechSynthesis.speak(u);
}
/** `wait`: say it only when nothing else is being said. `varied`: take a different recording each time, where there are several. */
export async function speak(text, { wait = false, varied = false } = {}) {
  if (!app.device.voice || !text || (wait && (busy || window.speechSynthesis?.speaking))) return;
  hush(); busy = true; const mine = turn, clips = await recorded(text, varied); if (mine !== turn) return; if (!app.device.voice) { busy = false; return; }
  if (!clips) { busy = false; improvise(text); return; }
  let at = audio.currentTime + 0.01;
  playing = clips.map(buffer => { const s = audio.createBufferSource(); s.buffer = buffer; s.connect(audio.destination); s.start(at); at += buffer.duration + (app.device.slow ? 0.25 : 0.1); return s; });
  playing.at(-1).onended = () => { if (mine === turn) { busy = false; playing = []; } };
}
/** Tells whether there is any voice to speak with: the recordings, or else one of the browser. Some browsers, mostly on Linux, have none, and only know after a moment. */
export function onVoices(tell) {
  let on = true, stop = () => {};
  recordings().then(() => on && tell(true), () => {
    if (!on) return; if (!('speechSynthesis' in window)) { tell(false); return; }
    const look = () => tell(speechSynthesis.getVoices().length > 0), t = setTimeout(look, 1500); if (speechSynthesis.getVoices().length) look(); speechSynthesis.addEventListener?.('voiceschanged', look);
    stop = () => { clearTimeout(t); speechSynthesis.removeEventListener?.('voiceschanged', look); };
  });
  return () => { on = false; stop(); };
}

const grab = async () => {
  if (!wanted || lock || requesting || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
  requesting = true; const mine = wakeTurn;
  try {
    const acquired = await navigator.wakeLock.request('screen');
    if (!wanted || mine !== wakeTurn || document.visibilityState !== 'visible') { await acquired.release(); return; }
    lock = acquired; acquired.addEventListener('release', () => { if (lock === acquired) lock = null; });
  } catch { /* unavailable or denied */ } finally { requesting = false; if (wanted && mine !== wakeTurn) grab(); }
};
export const awake = on => { wanted = on; wakeTurn++; if (on) grab(); else { const old = lock; lock = null; old?.release().catch(() => {}); } };
/** Only secure pages (https) may keep the screen on. */
export const canStayAwake = () => 'wakeLock' in navigator;
document.addEventListener('visibilitychange', grab);
