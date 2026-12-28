// After the last step: how was it, and what did it bring?
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { MOVES } from '../../data/moves.js';
import { bonus } from '../../engine/chain.js';
import { TESTS } from '../../engine/formats.js';
import { summary, withCount } from '../../engine/player.js';
import { CHECKS, checksFor } from '../../eye/form.js';
import { gains, like, repsOf, tonnage } from '../../engine/progress.js';
import { Demo, calm } from '../figure.jsx';
import { play as sound } from '../sound.js';
import { addSession, saveMe, set, useApp } from '../state.js';
import { clock, count, fit, heavy, weight } from '../text.js';
import { Icon, Meter, go } from '../ui.jsx';

const FEELS = [['easy', 'Easy', 'I could do much more'], ['good', 'Just right', 'Worked, with something left'], ['hard', 'Hard', 'That was my limit']];
export function Finish({ state, workout, onBack }) {
  const app = useApp(), s = useMemo(() => summary(state, workout), []),
    challenge = TESTS[workout.format.replace('test:', '')], test = challenge && s.items.some(i => i.move === challenge.move) ? challenge : null, saw = test && s.seen?.find(i => i.move === test.move)?.reps, [n, setN] = useState(saw ? String(saw) : ''), [note, setNote] = useState(''), sent = useRef(false);
  const need = test && (!Number.isInteger(Number(n)) || Number(n) < 1 || Number(n) > 2000);
  const save = feel => {
    if (need || sent.current) return; sent.current = true;
    const base = test ? withCount(s, workout, Number(n)) : s, before = app.sessions;
    const session = addSession({ ...base, feel, ...(note.trim() && { note: note.trim() }) });
    set({ play: null, workout: null, result: { session, gains: gains(before, session, app.me) } }); go('result');
  };
  const empty = !s.items.length && !s.stretched && !s.warmed;
  return (
    <main class="finish field"><div>
      <h1>{empty ? 'Nothing done yet' : 'Bell down.'}</h1>
      <p class="facts">{clock(s.seconds)}{repsOf(s) > 0 && !test && <><i />{count(repsOf(s), 'rep')}</>}{s.score && !test ? <><i />{s.score} rounds</> : null}</p>
      {empty ? <button type="button" class="btn" onClick={onBack}>Back to the workout</button> : <>
        {test && <label class="ask">How many {test.unit}?<input type="number" inputMode="numeric" min="1" max="2000" value={n} autoFocus onInput={e => setN(e.currentTarget.value)} />{n && need && <small>Enter a whole number from 1 to 2,000.</small>}{saw > 0 && <small>The camera counted {saw}. Change it if you know better.</small>}</label>}
        <h2>How did that feel?</h2>
        <div class="feels">{FEELS.map(([id, name, line]) => <button key={id} type="button" disabled={need} onClick={() => save(id)}><b>{name}</b><small>{line}</small></button>)}</div>
        <p class="soft">Your answer sets the next rep targets and how long your muscles get to rest.</p>
        <label class="ask small">A note for yourself, if you like<input value={note} maxLength={300} onInput={e => setNote(e.currentTarget.value)} /></label></>}
    </div></main>
  );
}

const PRAISE = ['That’s in the bank.', 'Future you says thanks.', 'The bell knows your name now.', 'One more than yesterday’s excuses.', 'Solid.', 'Clean work.'];
export function Result() {
  const app = useApp(), r = app.result, [step, setStep] = useState(0);
  useEffect(() => { if (!r) { go(''); return; } sound('bell'); const t = setTimeout(() => setStep(1), 350); return () => clearTimeout(t); }, []);
  if (!r) return null;
  const { session: s, gains: g } = r, kg = tonnage(s), big = like(kg), title = g.up ? `Level ${g.level.level}` : g.record ? 'New record' : g.week ? 'Week complete' : PRAISE[s.ended % PRAISE.length];
  const testId = s.format.replace('test:', ''), test = Object.hasOwn(TESTS, testId) ? TESTS[testId] : null;
  return (
    <div class="page result">
      <header class="field head">{!calm() && <Confetti big={g.up || g.record || g.week || g.badges.length > 0} />}<h1 style={fit(title)}>{title}</h1><p class="xp"><b><Count to={g.xp} /></b> points</p>
        <Demo class="poster" move={s.items[0]?.move ?? 'box-breathing'} bell={s.bell} /></header>
      <div class="gains">
        <section class="panel"><h2>Level {g.level.level}: {g.level.name}</h2><Meter value={step ? g.level.part : 0} label="Way to the next level" /><p>{count(g.level.to - g.level.xp, 'point')} to level {g.level.level + 1}</p></section>
        {g.skin && <section class="panel got"><h2>New bell: {g.skin.name}</h2><p>You can lift it from now on, in every demonstration.</p><button type="button" class="btn small" onClick={() => { saveMe({ skin: g.skin.id }); }} disabled={app.me.skin === g.skin.id}>{app.me.skin === g.skin.id ? 'It’s yours' : 'Take it'}</button></section>}
        {s.score > 0 && <section class={s.score > (g.best ?? 0) ? 'panel got' : 'panel'}>
          <h2>{test ? `${s.score} ${test.unit}` : count(s.score, 'round')}</h2>
          <p>{g.best === null ? 'Your first score' : s.score === g.best ? 'You matched your best' :
            `${count(Math.round(Math.abs(s.score - g.best) * 10) / 10, test ? 'rep' : 'round')} ${s.score > g.best ? 'above' : 'below'} your previous best of ${g.best}`} with {weight(s.bell, app.me.unit)}.</p>
        </section>}
        {g.badges.map(b => <section key={b.id} class="panel got"><Medal /><h2>{b.name}</h2><p>{b.text}</p></section>)}
        {s.chains && <section class="panel got"><h2>{Math.max(...s.chains)} clean in a row</h2><p>{s.chains.length > 1 ? `Your longest of ${s.chains.length} chains` : 'Your longest chain'} in this workout, {bonus(s.chains)} points on top.</p></section>}
        {g.quests.map(q => <section key={q.id} class="panel got"><h2><Icon name="check" /> Quest done</h2><p>{q.text}, 25 points</p></section>)}
        <section class="panel"><h2>{g.streak.left ? `${g.streak.done} of ${g.streak.goal} days this week` : g.streak.weeks > 1 ? `${g.streak.weeks} weeks in a row` : 'Goal of the week reached'}</h2><p>{g.streak.left ? `${count(g.streak.left, 'day')} to go. A rest day in between is fine.` : 'Rest counts too. See you when you like.'}</p></section>
        {s.seen && <section class="panel"><h2>What the camera saw</h2><ul class="did">{s.seen.map(i => <li key={i.move}><span><b>{Object.hasOwn(MOVES, i.move) ? MOVES[i.move].name : i.move}</b><small>{remark(i)}</small></span>{i.reps > 0 && checksFor(i.move).length > 0 && <b>{i.clean} of {i.reps - (i.unsure ?? 0)} clean</b>}</li>)}</ul></section>}
        {kg > 0 && <section class="panel"><h2>{heavy(kg, app.me.unit)} moved</h2>{big && <p>About {big}.</p>}</section>}
        <section class="panel"><h2>What you did</h2><ul class="did">{s.items.map(i => <li key={i.move}><a href={`#/moves/${i.move}`}>{Object.hasOwn(MOVES, i.move) ? MOVES[i.move].name : i.move}</a><b>{i.reps ? count(i.reps, 'rep') : `${i.seconds} s`}</b></li>)}</ul></section>
      </div>
      <div class="sticky"><button type="button" class="btn big" onClick={() => { set({ result: null }); go(''); }}>Good. Done.</button></div>
    </div>
  );
}
/** The fault that came up most, and the tempo. */
const remark = ({ cues, secs, unsure }) => { const [top] = Object.entries(cues).filter(([id]) => Object.hasOwn(CHECKS, id)).sort((a, b) => b[1] - a[1]); return [top && `${CHECKS[top[0]].text} (${top[1]}×)`, secs && `${secs} seconds a rep`, unsure && `${unsure} it could not judge`].filter(Boolean).join(', '); };
function Count({ to }) {
  const [n, setN] = useState(calm() ? to : 0);
  useEffect(() => { if (calm()) return; const from = performance.now(); let run; const f = () => { const p = Math.min(1, (performance.now() - from) / 1100); setN(Math.round(to * (1 - (1 - p) ** 3))); if (p < 1) run = requestAnimationFrame(f); }; run = requestAnimationFrame(f); return () => cancelAnimationFrame(run); }, [to]);
  return `+${n}`;
}
function Confetti({ big }) {
  const bits = useMemo(() => Array.from({ length: big ? 70 : 26 }, (_, i) => ({ '--x': `${Math.random() * 100}%`, '--r': `${Math.random() * 720 - 360}deg`, '--s': `${(Math.random() - 0.5) * 30}vw`, '--d': `${Math.random() * 0.5}s`, '--t': `${1.8 + Math.random() * 1.6}s`, background: `var(--${['pop', 'on', 'heat', 'ink'][i % 4]})` })), []);
  return <div class="confetti" aria-hidden="true">{bits.map((b, i) => <i key={i} style={b} />)}</div>;
}
export const Medal = ({ off }) => <span class={`medal ${off ? 'off' : ''}`} aria-hidden="true"><Icon name={off ? 'lock' : 'bell'} /></span>;
