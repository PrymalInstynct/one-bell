// Who is training? And on the first visit: with which bell, and how.
import { useEffect, useState } from 'preact/hooks';
import { GOALS } from '../../engine/generator.js';
import { LEVELS } from '../../engine/skills.js';
import { Demo } from '../figure.jsx';
import { choose, createMe, stay, useApp } from '../state.js';
import { UNITS, WEIGHTS, nearest, sizes, weight } from '../text.js';
import { codeOf } from '../theme.js';
import { Back, Chips, Icon, go, toggle } from '../ui.jsx';

export const AVOID = [{ id: 'knee', name: 'Knees' }, { id: 'shoulder', name: 'Shoulders' }, { id: 'back', name: 'Lower back' }, { id: 'wrist', name: 'Wrists' }];
export const LEVEL_LINES = { new: 'Never or hardly touched a kettlebell', some: 'I can deadlift, squat and swing one', solid: 'Cleans and presses feel normal', expert: 'Snatches and get-ups are old friends' };
export const TIMES = [8, 15, 20, 30, 45].map(n => ({ id: n, name: `${n} min` })), DAYS = [2, 3, 4, 5, 6].map(n => ({ id: n, name: `${n} days` }));
export const Weights = ({ value, onPick, unit, label = 'Bells you own' }) => <div class="weights" role="group" aria-label={label}>{sizes(unit, value).map(kg => <button key={kg} type="button" aria-pressed={value.includes(kg)} style={{ '--c': codeOf(kg) }} onClick={() => onPick(kg)}>{weight(kg, unit)}</button>)}</div>;

const STEPS = ['name', 'bell', 'level', 'goal', 'time', 'care'];
export function Welcome() {
  const app = useApp(), [step, setStep] = useState(app.profiles.length ? -1 : 0), [p, setP] = useState({ name: '', bells: [nearest(WEIGHTS.lb, 16)], unit: 'lb', level: 'new', goal: 'balance', minutes: 20, days: 3, avoid: [] });
  const change = x => setP({ ...p, ...x }), bell = p.bells.at(-1) ?? 16;
  const [busy, setBusy] = useState(null), pick = async id => { if (id === app.me?.id) return go(''); setBusy(id); if (await choose(id)) go(''); setBusy(now => (now === id ? null : now)); };
  // Whoever goes back while the other one is still loading goes on as before.
  useEffect(() => stay, []);
  if (step < 0) return (
    <main class="welcome field"><div class="who">{app.me && <Back to="">Today</Back>}<h1>Who’s lifting?</h1>
      <div class="people">{app.profiles.map(x => <button key={x.id} type="button" aria-current={x.id === app.me?.id ? 'true' : undefined} aria-busy={x.id === busy} onClick={() => pick(x.id)}><b aria-hidden="true">{x.name.slice(0, 1).toUpperCase()}</b><span>{x.name}{x.id === app.me?.id && <small>Training now</small>}</span></button>)}
        <button type="button" class="new" onClick={() => { stay(); setBusy(null); setStep(0); }}><b><Icon name="plus" /></b>Someone new</button></div></div></main>);
  const name = STEPS[step], last = step === STEPS.length - 1, ok = name === 'name' ? p.name.trim() : name === 'bell' ? p.bells.length : true;
  const next = e => { e.preventDefault(); if (!ok) return; if (!last) return setStep(step + 1); createMe({ ...p, name: p.name.trim(), bells: [...p.bells].sort((a, b) => a - b), bell }); go(''); };
  return (
    <main class="welcome field">
      <form onSubmit={next}>
        <div class="dots" role="img" aria-label={`Step ${step + 1} of ${STEPS.length}`}>{STEPS.map((s, i) => <i key={s} class={i <= step ? 'on' : ''} />)}</div>
        {name === 'name' && <><h1>One bell.<br />No boring days.</h1><p>A new kettlebell workout every day, built around what your body has rested.</p>
          <label class="ask">What should we call you?<input value={p.name} maxLength={30} autoComplete="off" autoFocus onInput={e => change({ name: e.currentTarget.value })} /></label></>}
        {name === 'bell' && <><h1>Which bells do you have?</h1><p>One is enough. Every workout uses a single bell. Buying your first? {p.unit === 'lb' ? '15 to 25 lb' : '8 to 12 kg'} suits smaller or newer lifters, {p.unit === 'lb' ? '35 lb' : '16 kg'} suits most people who already train.</p>
          <Weights value={p.bells} unit={p.unit} onPick={kg => change({ bells: toggle(p.bells, kg) })} />
          <Chips label="Unit" value={p.unit} options={UNITS} onPick={unit => change({ unit, bells: [...new Set(p.bells.map(kg => nearest(WEIGHTS[unit], kg)))] })} /></>}
        {name === 'level' && <><h1>How well do you know it?</h1><p>This decides which exercises you get first. Harder ones open as you practise.</p>
          <Chips big label="Experience" value={p.level} options={Object.entries(LEVELS).map(([id, l]) => ({ id, name: l.name, line: LEVEL_LINES[id] }))} onPick={level => change({ level })} /></>}
        {name === 'goal' && <><h1>What are you after?</h1><p>You can change this whenever you like.</p>
          <Chips big label="Goal" value={p.goal} options={Object.entries(GOALS).map(([id, g]) => ({ id, name: g.name, line: g.line }))} onPick={goal => change({ goal })} /></>}
        {name === 'time' && <><h1>What fits into your week?</h1><p>Promise yourself something you can keep on a bad week. Two days already build strength.</p>
          <h2>Days a week</h2><Chips label="Days a week" value={p.days} options={DAYS} onPick={days => change({ days })} />
          <h2>Minutes each time</h2><Chips label="Minutes each time" value={p.minutes} options={TIMES} onPick={minutes => change({ minutes })} /></>}
        {name === 'care' && <><h1>Anything that needs care?</h1><p>Tap what hurts or is recovering. We leave out the exercises that ask most of it.</p>
          <Chips label="Needs care" value={p.avoid} options={AVOID} onPick={id => change({ avoid: toggle(p.avoid, id) })} />
          <p class="care">Sharp pain, dizziness or chest pain means stop. If you are pregnant, have a heart condition, had surgery lately or are unsure, talk to your doctor before you start.</p></>}
        <div class="row">{(step > 0 || app.profiles.length > 0) && <button type="button" class="btn quiet" onClick={() => setStep(step - 1)}>Back</button>}<button class="btn" disabled={!ok}>{last ? 'Deal my first workout' : 'Next'}</button></div>
      </form>
      <Demo class="poster" move={['deadlift', 'goblet-squat', 'swing', 'row', 'halo', 'hip-flexor-stretch'][step]} bell={bell} />
    </main>
  );
}
