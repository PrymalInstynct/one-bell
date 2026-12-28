// Levels, charts, challenges, badges and the diary.
import { useState } from 'preact/hooks';
import './progress-charts.css';
import { MOVES } from '../../data/moves.js';
import { FORMATS, TESTS } from '../../engine/formats.js';
import { build } from '../../engine/generator.js';
import { SKINS, badges, level, like, minutesOf, records, repsOf, streak, swings, tonnage, xp } from '../../engine/progress.js';
import { practice, unlock } from '../../engine/skills.js';
import { Calendar, Tries, WeekBars } from '../charts.jsx';
import { Still, lookFor } from '../figure.jsx';
import { removeSession, saveMe, set, useApp } from '../state.js';
import { count, day, formatName, heavy, minutes, weight } from '../text.js';
import { Icon, Meter, Sheet, go } from '../ui.jsx';
import { Medal } from './Finish.jsx';

const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
export function Progress() {
  const { me, sessions } = useApp(), [more, setMore] = useState(10), [open, setOpen] = useState(null), points = xp(sessions), lv = level(points), run = streak(sessions, me.days), won = badges(sessions, me.days), best = records(sessions), kg = sum(sessions, tonnage), done = practice(sessions);
  const start = o => { set({ workout: build(me, sessions, o) }); go('workout'); };
  const facts = [[count(sessions.length, 'workout').split(' ')[0], sessions.length === 1 ? 'workout' : 'workouts'], [Math.round(sum(sessions, minutesOf)).toLocaleString('en-US'), 'minutes'], [sum(sessions, repsOf).toLocaleString('en-US'), 'reps'], [sum(sessions, swings).toLocaleString('en-US'), 'swings']];
  return (
    <div class="page progress">
      <header class="field head"><h1>Level {lv.level}<br /><small>{lv.name}</small></h1><Meter value={lv.part} label={`Way to level ${lv.level + 1}`} /><p>{count(points, 'point')}. {count(lv.to - points, 'point')} to level {lv.level + 1}.</p></header>
      {sessions.length > 0 ? <><div class="board"><WeekBars sessions={sessions} /></div><div class="board"><Calendar sessions={sessions} /></div></> : <p class="panel">Your charts start with your first workout. <a href="#/">Pick one</a>, even a short one.</p>}
      <dl class="facts-grid">{facts.map(([n, name]) => <div key={name}><dt>{name}</dt><dd>{n}</dd></div>)}<div class="wide"><dt>moved in total{kg >= 25 && `, about ${like(kg)}`}</dt><dd>{heavy(kg, me.unit)}</dd></div><div class="wide"><dt>longest run of good weeks{run.spare > 0 && `, ${count(run.spare, 'spare week')} saved`}</dt><dd>{count(run.best, 'week')}</dd></div></dl>
      <section><h2>Challenges</h2><p class="soft">Always the same, so you can see the difference. Once a month is plenty.</p><ul class="tests">{Object.entries(TESTS).map(([id, t]) => { const r = best.find(x => x.id === id), free = unlock(t.move, me, done).open; return <li key={id} class="panel"><div><b>{t.name}</b><small>{r ? `Best ${r.best} with ${weight(r.bell, me.unit)}, ${day(r.when)}` : free ? 'Not tried yet' : `Opens with ${MOVES[t.move].name.toLowerCase()}`}</small></div>{r && <Tries tries={r.tries} unit={r.unit} />}<button type="button" class="btn small" disabled={!free} aria-label={`Start ${t.name}`} onClick={() => start({ format: `test:${id}`, seed: `${id}-${sessions.length}` })}>{free ? 'Try' : <Icon name="lock" />}</button></li>; })}</ul></section>
      <section><h2>Bells to collect</h2><ul class="skins">{SKINS.map(s => { const has = lv.level >= s.level, look = lookFor(me.bell, false, s.id); return <li key={s.id}><button type="button" disabled={!has} aria-pressed={me.skin === s.id} onClick={() => saveMe({ skin: s.id })}><Bell look={look} /><b>{s.name}</b><small>{has ? (me.skin === s.id ? 'In use' : 'Use it') : `Level ${s.level}`}</small></button></li>; })}</ul></section>
      <section><h2>Badges <small>{won.filter(b => b.done).length} of {won.length}</small></h2><ul class="badges">{[...won].sort((a, b) => b.done - a.done || b.value / b.need - a.value / a.need).map(b => <li key={b.id} class={b.done ? 'done' : ''}><Medal off={!b.done} /><b>{b.name}</b><small>{b.text}</small>{!b.done && b.need > 1 && <Meter value={b.value / b.need} label={`${Math.round(b.value)} of ${b.need}`} />}</li>)}</ul></section>
      {sessions.length > 0 && <section><h2>Diary</h2><ul class="diary">{[...sessions].reverse().slice(0, more).map(s => <li key={s.id}><button type="button" onClick={() => setOpen(s)}><span><b>{s.title || formatName(s.format)}</b><small>{day(s.ended)}, {minutes(s.seconds)}, {weight(s.bell, me.unit)}</small></span><Icon name="next" /></button></li>)}</ul>{sessions.length > more && <button type="button" class="btn quiet" onClick={() => setMore(more + 20)}>Show older ones</button>}</section>}
      <p class="foot"><a href="#/evidence">What all this is based on</a></p>
      {open && <Sheet title={open.title || formatName(open.format)} onClose={() => setOpen(null)}><p>{new Date(open.ended).toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' })}. {formatName(open.format)}, {minutes(open.seconds)} with {weight(open.bell, me.unit)}, felt {{ easy: 'easy', good: 'just right', hard: 'hard' }[open.feel]}.{open.score ? ` Result: ${open.score}.` : ''}</p>{open.note && <blockquote>{open.note}</blockquote>}
        <ul class="did">{open.items.map(i => <li key={i.move}><Still move={i.move} /><span>{Object.hasOwn(MOVES, i.move) ? MOVES[i.move].name : i.move}</span><b>{i.reps ? count(i.reps, 'rep') : `${i.seconds} s`}</b></li>)}</ul>
        <div class="stack">{open.seed && (Object.hasOwn(FORMATS, open.format) || (open.format.startsWith('test:') && Object.hasOwn(TESTS, open.format.slice(5)))) && open.picks?.every(p => Object.hasOwn(MOVES, p)) && <button type="button" class="btn" onClick={() => start({ format: open.format, minutes: open.minutes, seed: open.seed, bell: open.bell, ...(open.format.startsWith('test:') ? {} : { picks: open.picks }) })}>Do it again</button>}<button type="button" class="btn quiet" onClick={() => { removeSession(open.id); setOpen(null); }}>Delete from the diary</button></div></Sheet>}
    </div>
  );
}
const Bell = ({ look }) => <svg viewBox="0 0 48 56" aria-hidden="true"><path d="M13 27 10.500 11.500C10 7.500 12.500 5 16.500 5h15c4 0 6.500 2.500 6 6.500L35 27" fill="none" stroke={look.bell} stroke-width="6.500" stroke-linejoin="round" /><path d="M13.500 23.500 12.700 19M34.500 23.500l.800-4.500" stroke={look.band} stroke-width="6.500" /><circle cx="24" cy="36" r="17" fill={look.bell} /><path d="M12 31a13 13 0 0 1 9-8" fill="none" stroke="#fff" stroke-opacity={0.25 + look.shine * 0.5} stroke-width="3" stroke-linecap="round" /></svg>;
