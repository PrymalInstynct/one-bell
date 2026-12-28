import { describe, expect, it } from 'vitest';
import { gains, personalBest } from '../src/engine/progress.js';
import { back, done, end, paceFor, saw, skip, start, summary } from '../src/engine/player.js';
import { MOVES } from '../src/data/moves.js';
import { cut, lines, previewLine, voiceLine } from '../src/voice/lines.js';

describe('coaching detail', () => {
  it('keeps essential lines at every level and filters only optional minimal cues', () => {
    for (const detail of ['minimal', 'standard', 'detailed', 'unknown']) {
      expect(voiceLine(detail, 'essential', 'Keep moving')).toBe('Keep moving');
    }
    for (const kind of ['guidance', 'rep', 'streak', 'half']) expect(voiceLine('minimal', kind, 'Move well')).toBe('');
    expect(voiceLine('minimal', 'breath', 'In')).toBe('In');
    expect(voiceLine('standard', 'guidance', 'Hips back', 'Long spine')).toBe('Hips back');
  });

  it('uses recorded previews and technique cues across the movement library', () => {
    const pack = new Set(lines()), clips = text => cut(text, line => pack.has(line));
    for (const [detail, n] of [['minimal', 2], ['standard', 3], ['detailed', 4]]) {
      expect(clips(previewLine(detail))).toHaveLength(n);
    }
    for (const { say } of Object.values(MOVES)) {
      expect(clips(voiceLine('detailed', 'guidance', say[0], say[1]))).not.toBeNull();
      expect(clips(voiceLine('detailed', 'half', say[1] ?? 'Halfway', say[2]))).not.toBeNull();
    }
  });

  it('adds detailed compositions cleanly, including an extra without a base line', () => {
    expect(voiceLine('detailed', 'guidance', 'Hips back.', 'Long spine')).toBe('Hips back. Long spine');
    expect(voiceLine('detailed', 'essential', 'Ready', 'Long spine')).toBe('Ready. Long spine');
    expect(voiceLine('detailed', 'guidance', '', 'Long spine')).toBe('Long spine');
    expect(voiceLine('detailed', 'essential', 'Keep moving')).toBe('Keep moving');
  });
});

describe('best scores and live pace', () => {
  const session = (more = {}) => ({ ended: 1, seconds: 300, bell: 16, format: 'density', minutes: 5, picks: ['swing'], items: [], score: 3.2, ...more });
  const density = (more = {}) => ({ format: 'density', title: 'Density', minutes: 5, bell: 16, picks: ['swing'], showPace: true,
    blocks: [{ kind: 'main', name: 'Main', cap: 40, steps: [1, 1, 2, 2].map(round => ({ do: 'work', move: 'swing', reps: 8, round })) }], ...more });

  it('uses the best matching challenge score and density plan, bell included', () => {
    const workout = density();
    expect(personalBest([session({ score: 0 }), session({ score: 4 }), session({ score: 3, bell: 20 })], workout)).toBe(4);
    expect(personalBest([session({ minutes: 6, score: 8 }), session({ picks: ['goblet-squat'], score: 7 })], workout)).toBe(null);
    const challenge = { ...workout, format: 'test:swing-5' };
    expect(personalBest([session({ format: challenge.format, score: 12, bell: 16, minutes: 3, picks: ['row'] }), session({ format: challenge.format, score: 99, bell: 20 })], challenge)).toBe(12);
    expect(personalBest([session()], { ...workout, bell: 20 })).toBe(null);
  });

  it('reports the prior matching best through gains', () => {
    const before = [session({ score: 3.1 }), session({ score: 3.5, minutes: 7 }), session({ score: 9, bell: 20 })];
    expect(gains(before, session({ ended: 2, score: 3.4 }), { days: 3 }).best).toBe(3.1);
  });

  it('compares completed density rounds, ignores a partial round, and agrees with the saved summary', () => {
    const workout = density(); let state = start(workout);
    state = skip(state).state;
    state = done(state).state;
    state = done(state).state;
    expect(state.list[state.i].round).toBe(2);
    state = { ...state, inBlock: 20 };
    expect(paceFor(state, workout, 3.2)).toEqual({ score: 1, target: 1.6, delta: -0.6, rounds: true });
    const partial = end(saw(state, { reps: 3, clean: 3, marks: 'ccc', secs: 2, cues: {} })).state;
    expect(summary(partial, workout).score).toBe(1);
    const rewound = back(partial).state;
    expect(paceFor(rewound, workout, 3.2)?.score).toBe(0.5);
    expect(summary(rewound, workout).score).toBe(0.5);
  });

  it('honors disabled pace and leaves rep pace unknown until the camera counts', () => {
    const workout = { format: 'test:swing-5', showPace: true, blocks: [{ kind: 'main', test: 'swing-5', steps: [{ do: 'work', move: 'swing', seconds: 300 }] }] };
    let state = { ...start(workout), i: 1, t: 60 };
    expect(paceFor(state, workout, 100)).toEqual({ score: null, target: 20, delta: null, rounds: false });
    state = { ...state, eye: { reps: 23 } };
    expect(paceFor(state, workout, 100)).toEqual({ score: 23, target: 20, delta: 3, rounds: false });
    expect(paceFor(state, { ...workout, showPace: false }, 100)).toBe(null);
  });
});
