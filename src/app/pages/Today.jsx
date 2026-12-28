// The front page: three workouts to choose from, the week, and the quests of the day.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { MOVES } from '../../data/moves.js';
import { dayKey, startOfDay, startOfWeek } from '../../engine/days.js';
import { FORMATS } from '../../engine/formats.js';
import { deal, redeal } from '../../engine/generator.js';
import { level, quests, streak, xp } from '../../engine/progress.js';
import { MUSCLES, hoursTo, readiness } from '../../engine/recovery.js';
import { Demo, Still } from '../figure.jsx';
import { play } from '../sound.js';
import { set, useApp } from '../state.js';
import { count, fit, minutes, weight } from '../text.js';
import { Chips, Icon, Meter, go } from '../ui.jsx';
import { TIMES } from './Welcome.jsx';
import './today.css';

/** The same hand all day, unless something was done or new cards were asked for. */
export function useDeal(app) {
  const key = dayKey(Date.now()), day = app.day?.key === key ? app.day : { key, n: 0, minutes: app.me.minutes }, last = app.sessions.at(-1);
  const now = Math.max(startOfDay(Date.now()) + 12 * 3600e3, last?.ended ?? 0);
  const options = { minutes: day.minutes, now, seed: `${key}-${app.me.id.slice(0, 8)}-${app.sessions.length}` };
  const cards = useMemo(() => deal(app.me, app.sessions, { ...options, seed: `${options.seed}-${day.n}` }), [app.me, app.sessions, day.n, day.minutes, key]);
  const change = x => set({ day: { ...day, ...x } });
  return { cards, day, change, again: w => change({ n: redeal(app.me, app.sessions, options, day.n, w) }) };
}
export function Today() {
  const app = useApp(), { me, sessions } = app, { cards, day, change, again } = useDeal(app), [pick, setPick] = useState(0), [show, setShow] = useState(0);
  const swipe = useRef(null), w = cards[pick] ?? cards[0], move = w?.picks[show % w.picks.length];
  useEffect(() => { setShow(0); const t = setInterval(() => setShow(n => n + 1), 7000); return () => clearInterval(t); }, [w?.seed, w?.minutes]);
  if (!move) return <div class="page"><h1>No exercises available</h1><p>Bring an exercise back in <a href="#/settings">Settings</a> to get a workout.</p></div>;
  const startSwipe = e => { swipe.current = e.touches.length === 1 ? e.touches[0] : null; };
  const endSwipe = e => {
    const from = swipe.current, to = e.changedTouches[0]; swipe.current = null;
    if (!from || !to || cards.length < 2) return;
    const dx = to.clientX - from.clientX, dy = to.clientY - from.clientY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) setPick(i => (i + (dx < 0 ? 1 : -1) + cards.length) % cards.length);
  };
  const open = () => { set({ workout: w }); go('workout'); };
  const points = xp(sessions), lv = level(points), daily = quests(sessions), week = streak(sessions, me.days), paused = app.play?.workout;
  return (
    <div class="today">
      <section class="poster-card field" aria-label="Today’s workout">
        <header class="bar"><strong class="brand">One Bell</strong><a class="me" href="#/who"><span><b>{me.name}</b> <small>Switch user</small></span><i aria-hidden="true">{me.name.slice(0, 1).toUpperCase()}</i></a></header>
        {paused && <a class="resume" href="#/play" onClick={() => set({ workout: paused })}><span><b>{paused.title}</b> {app.play.over ? 'is ready to save' : 'is waiting where you left it'}</span><span class="btn small">Go on</span></a>}
        <div class="poster-text" onTouchStart={startSwipe} onTouchEnd={endSwipe} onTouchCancel={() => { swipe.current = null; }}>
          <div class="pick-line"><p class="role">{w.role}</p>{cards.length > 1 && <div role="group" aria-label="Today’s workouts">{cards.map((c, i) =>
            <button type="button" key={c.seed} aria-label={`Show ${c.title}`} aria-pressed={i === pick} onClick={() => setPick(i)}><i /></button>)}</div>}</div>
          <h1 aria-live="polite" key={w.seed + w.minutes} style={fit(w.title)}>{w.title}</h1>
          <p class="facts">{minutes(w.seconds)}<i />{FORMATS[w.format].name}<i />{weight(w.bell, me.unit)}</p><p class="why">{w.why}</p>{cards.length > 1 && <p class="swipe-hint">Swipe here for another workout</p>}</div>
        <Demo class="poster" move={move} side={MOVES[move].sides === 2 && show % 2 ? 'L' : undefined} zoom={1.02}><a class="tag" href={`#/moves/${move}`}>{MOVES[move].name}</a></Demo>
        <div class="poster-act"><button type="button" class="btn big" onClick={open}>Let’s go<Icon name="next" /></button>
          <button type="button" class="btn quiet" onClick={() => { again(w); setPick(0); play('deal'); }}><Icon name="deal" />Deal again</button></div>
      </section>
      <section class="hand">{cards.length > 1 ? <><p class="today-eyebrow">More for today</p><h2>Choose your workout</h2></> : <p>No lifts available. You can bring exercises back in <a href="#/settings">Settings</a>.</p>}
        <div class="cards">{cards.map((c, i) => i !== pick && <button key={c.seed} type="button" class="card deal" onClick={() => { setPick(i); scrollTo({ top: 0, behavior: 'smooth' }); }}>
          <Still move={c.picks[0]} /><span class="role">{c.role}</span><b>{c.title}</b><span>{minutes(c.seconds)}, {FORMATS[c.format].name.toLowerCase()}</span></button>)}</div>
        <Chips label="How long today?" value={day.minutes} options={TIMES} onPick={m => { change({ minutes: m }); setPick(0); }} /></section>
      <Recovery sessions={sessions} />
      <Week sessions={sessions} week={week} />
      <section class="quests panel"><h2>Today’s quests</h2><ul>{daily.map(q => <li key={q.id} class={q.done ? 'done' : ''}><span class="tick">{q.done && <Icon name="check" />}</span>{q.text}<small>{q.done ? 'Done' : '+25'}</small></li>)}</ul>
        <a class="levelbar" href="#/progress"><span><b>{lv.name}</b>{count(lv.to - points, 'point')} to level {lv.level + 1}</span><Meter value={lv.part} label={`Way to level ${lv.level + 1}`} /></a></section>
      <Household app={app} />
      <p class="foot"><a href="#/evidence">What all this is based on</a></p>
    </div>
  );
}
function Recovery({ sessions }) {
  const resting = Object.entries(readiness(sessions)).filter(([, v]) => hoursTo(v) > 0).sort((a, b) => a[1] - b[1]);
  const names = resting.slice(0, 2).map(([id]) => MUSCLES[id]).join(', ');
  return <section class="recovery panel">
    <div><p class="today-eyebrow">Recovery estimate</p>
      <h2>{!sessions.length ? 'Start your first workout' : resting.length ? `${count(resting.length, 'muscle group')} recovering` : 'All muscle groups rested'}</h2>
      <p>{!sessions.length ? 'See your recovery estimate after you train.' : resting.length ? `${names}${resting.length > 2 ? ` and ${resting.length - 2} more` : ''}` : 'Based on your recent workouts.'}</p>
    </div><a href="#/body">Body map <Icon name="next" /></a>
  </section>;
}
function Week({ sessions, week }) {
  const monday = startOfWeek(Date.now()), today = dayKey(Date.now());
  const days = Array.from({ length: 7 }, (_, i) => { const t = startOfDay(monday, i), key = dayKey(t); return { key, name: new Date(t).toLocaleDateString('en-US', { weekday: 'long' }), done: sessions.some(s => dayKey(s.ended) === key), today: key === today, past: key < today }; });
  const line = week.left === 0 ? 'Goal reached. Everything from here is a bonus.' : week.left > week.days ? `${count(week.done, 'day')} of ${week.goal}. Every workout still counts.` : `${count(week.left, 'day')} to go${week.left === week.days ? ', starting today' : `, ${week.days === 1 ? 'today is the last chance' : `${week.days} days left`}`}.`;
  return (
    <section class="week panel"><p class="today-eyebrow">This week</p>
      <h2>{week.done} of {week.goal} days{week.weeks > 0 && <small>{count(week.weeks, 'week')} in a row</small>}</h2>
      <Meter value={Math.min(1, week.done / week.goal)} label="Weekly goal" />
      <ol>{days.map(d => <li key={d.key} class={`${d.done ? 'done' : ''} ${d.today ? 'is-today' : ''} ${d.past ? 'past' : ''}`} aria-label={`${d.name}: ${d.done ? 'trained' : d.past ? 'rest' : 'open'}`}><i>{d.done && <Icon name="check" />}</i>{d.name.slice(0, 1)}</li>)}</ol>
      <p>{line}{week.spare > 0 && ` You have ${count(week.spare, 'spare week')} saved up.`}</p><a class="today-link" href="#/progress">See your progress <span aria-hidden="true">→</span></a></section>
  );
}
/** Friendly company: minutes of this week for everyone who uses this server. */
function Household({ app }) {
  const from = startOfWeek(Date.now()), others = app.profiles.filter(p => p.id !== app.me.id); if (!others.length) return null;
  const all = app.profiles.map(p => ({ ...p, min: Math.round((p.id === app.me.id ? app.sessions : app.household.filter(h => h.profile === p.id)).filter(s => s.ended >= from).reduce((n, s) => n + s.seconds, 0) / 60) })).sort((a, b) => b.min - a.min), top = Math.max(1, ...all.map(p => p.min)), sum = all.reduce((n, p) => n + p.min, 0);
  return <section class="house panel"><h2>At your place this week</h2><p>{sum ? `${count(sum, 'minute')} together.` : 'Nobody has started yet. Be the first.'}</p><ul>{all.map(p => <li key={p.id}><span>{p.name}{p.id === app.me.id && ' (you)'}</span><Meter value={p.min / top} label={`Minutes of ${p.name}`} /><b>{p.min} min</b></li>)}</ul></section>;
}
