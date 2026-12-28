import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MOVES } from '../src/data/moves.js';
import { FORMATS, TESTS } from '../src/engine/formats.js';
import { build } from '../src/engine/generator.js';
import { done, start, tick } from '../src/engine/player.js';
import { GO, SECONDS, TAKES, announce, clean, cut, inARow, lines, lost, unpack, vary } from '../src/voice/lines.js';

const open = name => { const b = readFileSync(new URL(`../src/voice/${name}.bin`, import.meta.url)); return unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const known = new Set(lines()), has = x => known.has(x);

describe('voice', () => {
  // When this fails, a text has changed: run `uv run scripts/voice.py`.
  for (const name of ['heart', 'heart-slow', 'michael', 'michael-slow']) it(`has a recording of every sentence: ${name}`, () => {
    const pack = open(name); expect(lines().filter(l => !pack.has(l))).toEqual([]); expect(Object.keys(pack.list).filter(l => !has(l))).toEqual([]);
    for (const l of lines()) { const b = new Uint8Array(pack.clip(l)); expect(b.length, l).toBeGreaterThan(500); expect(b[0] === 0xff && (b[1] & 0xe0) === 0xe0 || String.fromCharCode(...b.slice(0, 3)) === 'ID3', l).toBe(true); }
  });
  for (const m of Object.values(MOVES)) it(`can say ${m.name} and its cues`, () => {
    for (const side of m.sides === 2 ? ['L', 'R', null] : [null]) for (const event of ['ready', 'rest']) {
      const step = { do: 'work', move: m.id, side, reps: 8, block: 0 }, now = { i: 1, list: [{ do: 'ready', block: 0 }, { do: 'rest', block: 0 }, step] }, text = announce(event, now, [{ name: 'Warm-up' }]);
      expect(text).toContain(m.name); expect(cut(text, has), text).not.toBeNull();
    }
    expect(cut(lost(m.id), has), lost(m.id)).not.toBeNull(); expect(m.say.length).toBeGreaterThan(0); for (const s of m.say) expect(has(clean(s)), s).toBe(true);
  });
  // Plays whole workouts: every movement, warm-ups and stretches too, is announced before it starts or as it does.
  for (const format of [...Object.keys(FORMATS), ...Object.keys(TESTS).map(t => `test:${t}`)]) it(`announces everything in ${format}`, () => {
    for (let seed = 0; seed < 12; seed++) {
      const rest = seed % 3 ? {} : { exercise: SECONDS[seed], set: SECONDS[seed + 1], round: SECONDS[seed + 2] }, w = build({ level: ['new', 'some', 'expert'][seed % 3], goal: 'balance', bell: 16, rest }, [], { format, minutes: [10, 20, 40][seed % 3], seed: `v${seed}` });
      let state = { ...start(w), camera: seed % 2 === 1 }, said = announce('ready', state, w.blocks); expect(cut(said, has), said).not.toBeNull();
      const hear = r => {
        state = r.state;
        for (const e of r.events) {
          const text = announce(e, state, w.blocks); if (text) { expect(cut(text, has), text).not.toBeNull(); if (/^(ready|rest|go)$/.test(e) && !(e === 'go' && MOVES[state.list[state.i].move].phases)) said = text; } // a counted breath begins with its first word, the name came before
          if (e === 'go') { const at = state.list[state.i]; expect(said).toContain(MOVES[at.move].name); if (at.side) expect(said).toMatch(at.side === 'L' ? /left/ : /right/); }
        }
      };
      for (let n = 0; n < 20000 && !state.over; n++) hear(state.list[state.i].reps && !state.resting && state.t > 5 ? done(state) : tick(state, 0.5));
      expect(state.over).toBe(true);
    }
  });
  // One word for each second of breathing. A second is 6000 bytes: the recordings have 48 kbit/s.
  for (const name of ['heart', 'heart-slow', 'michael', 'michael-slow']) it(`counts a breath without falling behind: ${name}`, () => { const pack = open(name); for (const word of ['In', 'Hold', 'Out', '2', '3', '4']) expect(pack.clip(word).byteLength / 6000, word).toBeLessThan(0.95); });
  it('puts a text together from recordings, or not at all', () => {
    expect(cut('Rest. Next: Goblet squat. 8 reps. ', has)).toEqual(['Rest', 'Next: Goblet squat', '8 reps']); expect(cut('Time! Well done.', has)).toEqual(['Time! Well done']); expect(cut('Rest. Something else.', has)).toBeNull(); expect(cut('', has)).toBeNull();
  });
  it('composes camera counts from recordings through 999, including a streak', () => {
    const available = new Set(['60', '1', '9', 'hundred', '90', 'clean in a row']);
    expect(cut('61', available.has.bind(available))).toEqual(['60', '1']);
    expect(cut('999', available.has.bind(available))).toEqual(['9', 'hundred', '90', '9']);
    expect(cut('999 clean in a row', available.has.bind(available))).toEqual(['9', 'hundred', '90', '9', 'clean in a row']);
  });
  it('has several recordings of every number it counts with, and never plays the same take twice running', () => {
    for (const line of [GO, '1', '7', '60']) {
      const heard = Array.from({ length: 60 }, () => vary(line, has)); expect(new Set(heard).size, line).toBe(TAKES); heard.forEach((x, i) => { expect(has(x), x).toBe(true); if (i) expect(x).not.toBe(heard[i - 1]); });
    }
    const set = Array.from({ length: 20 }, (_, i) => vary(String(i + 1), has).split('~')[1]); set.forEach((x, i) => { if (i) expect(x).not.toBe(set[i - 1]); });
    expect(vary('Rest', has)).toBe('Rest'); expect(vary('8', x => x === '8')).toBe('8');
    for (const name of ['heart', 'michael']) { const pack = open(name), clips = ['8', '8~2', '8~3', '8~4'].map(x => Buffer.from(pack.clip(x)).toString('base64')); expect(new Set(clips).size, name).toBe(4); }
  });
  it('says which part of the workout is over, what the body has to do, and the chain', () => {
    const at = (event, step, move = 'goblet-squat') => announce(event, { i: 0, list: [{ block: 0, ...step }, { do: 'work', move, side: null, reps: 8, block: 0 }] }, [{ name: 'Pair A' }]).trim();
    expect(at('ready', { do: 'ready', section: { from: 'warm', to: 'main' }, shift: 'stand' })).toBe('Warm-up done. Rest. Now the exercises. Stand up. Next: Goblet squat. 8 reps.');
    expect(at('ready', { do: 'ready', section: { from: 'main', to: 'stretch' } })).toContain('Exercises done. Rest. Now the stretches. Next:');
    expect(at('rest', { do: 'rest', shift: 'side' })).toBe('Rest. Switch sides. Next: Goblet squat. 8 reps.');
    for (const shift of ['side', 'floor', 'stand']) for (const event of ['ready', 'rest']) for (const section of [undefined, { from: 'warm', to: 'main' }]) { const text = `${inARow(12)}. ${at(event, { do: event, shift, section })}`; expect(cut(text, has), text).not.toBeNull(); }
  });
  it('has recorded composite cap, pause, resume, end and hand-switch lines', () => {
    for (const text of ['Time! Well done.', 'Paused', 'That’s it', 'Switch hands']) expect(cut(text, has), text).not.toBeNull();
    const w = build({ level: 'expert', goal: 'balance', bell: 16 }, [], { format: 'test:pushup-2', seed: 'voice-switch' });
    const state = start(w);
    state.i = state.list.findIndex(s => s.do === 'work' && w.blocks[s.block].test === 'pushup-2');
    const minute = tick({ ...state, t: 59 }, 1);
    expect(minute.events).toContain('minute');
    const switchText = announce('minute', minute.state, w.blocks);
    expect(switchText).toBe('1 minute to go. Switch hands.'); expect(cut(switchText, has)).not.toBeNull();
    const timed = { i: 0, t: 7, list: [{ do: 'work', move: 'swing', seconds: 30 }] };
    expect(announce('resume', timed, [])).toContain('23 seconds');
    expect(cut(announce('resume', timed, []), has)).not.toBeNull();
    expect(cut('Time! Well done. Stretch. Get ready.', has)).toEqual(['Time! Well done', 'Stretch', 'Get ready']);
    expect(announce('end', state, w.blocks)).toBe('That’s it');
  });
  it('pins SHA-256 checksums for downloaded voice model files', () => {
    const script = readFileSync(new URL('../scripts/voice.py', import.meta.url), 'utf8');
    expect(script).toMatch(/"kokoro\.onnx":\s*\("kokoro-v1\.0\.onnx",\s*"[0-9a-f]{64}"\)/);
    expect(script).toMatch(/"voices\.bin":\s*\("voices-v1\.0\.bin",\s*"[0-9a-f]{64}"\)/);
    expect(script).toContain('verify(');
  });
  it('tracks Kokoro model releases and Python tools in renovate.json without automerge', () => {
    const script = readFileSync(new URL('../scripts/voice.py', import.meta.url), 'utf8');
    const config = JSON.parse(readFileSync(new URL('../renovate.json', import.meta.url), 'utf8'));
    const [models, pypi] = config.customManagers;
    const modelMatch = new RegExp(models.matchStrings[0]).exec(script);
    expect(modelMatch?.groups?.currentValue).toBe('1.0');
    const tagRegex = new RegExp(models.extractVersionTemplate);
    expect(tagRegex.exec('model-files-v1.1')?.groups?.version).toBe('1.1');
    expect(tagRegex.exec('model-files')).toBeNull();
    const deps = [...script.matchAll(new RegExp(pypi.matchStrings[0], 'g'))].map(m => `${m.groups.depName}==${m.groups.currentValue}`);
    expect(deps).toEqual(['kokoro-onnx==0.6.1', 'soundfile==0.14.0']);
    const modelRule = config.packageRules.find(r => r.matchPackageNames?.includes('https://github.com/thewh1teagle/kokoro-onnx'));
    expect(modelRule?.automerge).toBe(false);
    expect(modelRule?.commitMessagePrefix).toBe('ci(deps):');
  });
});
