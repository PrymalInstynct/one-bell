// How rested every muscle is, and how much it has worked this week.
import { useMemo, useState } from 'preact/hooks';
import { list } from '../../data/moves.js';
import { weekly } from '../../engine/progress.js';
import { MUSCLES, hoursTo, readiness } from '../../engine/recovery.js';
import { careful } from '../../engine/skills.js';
import { BodyMap, Still } from '../figure.jsx';
import { useApp } from '../state.js';
import { tone } from '../theme.js';
import { Chips } from '../ui.jsx';

/** One hue from rested (pale, like the figure) to busy (strong). */
const PALE = [236, 234, 228];
const heat = busy => { const hot = tone('heat').match(/\w\w/g).map(h => parseInt(h, 16)), t = Math.max(0, Math.min(1, busy)); return `rgb(${PALE.map((c, k) => Math.round(c + (hot[k] - c) * t)).join()})`; };
const when = h => (h <= 0 ? 'Ready' : h < 20 ? `Ready in about ${h} hours` : h < 36 ? 'Ready tomorrow' : `Ready in ${Math.round(h / 24)} days`);

export function Body() {
  const { me, sessions } = useApp(), [mode, setMode] = useState('rest'), now = Date.now();
  const ready = useMemo(() => readiness(sessions, now), [sessions]), sets = useMemo(() => weekly(sessions, now), [sessions]);
  const rows = Object.entries(MUSCLES).map(([id, name]) => ({ id, name, busy: 1 - ready[id], sets: sets[id], hours: hoursTo(ready[id]) })).sort((a, b) => (mode === 'rest' ? b.busy - a.busy : b.sets - a.sets));
  const colour = m => heat(mode === 'rest' ? (1 - ready[m]) * 1.15 : sets[m] / 14), tag = `${mode}${sessions.length}${Math.floor(now / 36e5)}${me.id}`, tired = rows.filter(r => r.busy > 0.3);
  const help = tired.length ? list('stretch').filter(m => !careful(m, me)).map(m => ({ m, v: tired.reduce((n, r) => n + (m.muscles[r.id] ?? 0) * r.busy, 0) })).sort((a, b) => b.v - a.v).filter(x => x.v > 0.2).slice(0, 3) : [];
  return (
    <div class="page body-page"><h1>{mode !== 'rest' ? 'Sets this week' : tired.length ? 'Still busy' : rows.some(r => r.hours > 0) ? 'Mostly rested' : 'All rested'}</h1>
      <Chips label="Show" value={mode} options={[{ id: 'rest', name: 'Recovery' }, { id: 'sets', name: 'Last 7 days' }]} onPick={setMode} />
      <div class="board bodies"><BodyMap dark angle={0} colour={colour} tag={`${tag}f`} label="Body from the front, details in the list" /><BodyMap dark angle={180} colour={colour} tag={`${tag}b`} label="Body from the back, details in the list" />
        <div class="legend"><span>{mode === 'rest' ? 'Rested' : 'No sets'}</span><i aria-hidden="true">{[0, 0.2, 0.4, 0.6, 0.8, 1].map(x => <b key={x} style={{ background: heat(x) }} />)}</i><span>{mode === 'rest' ? 'Still busy' : '14 or more'}</span></div></div>
      <section><ul class="muscle-list">{rows.map(r => <li key={r.id}><i style={{ background: colour(r.id) }} aria-hidden="true" /><span>{r.name}</span><b>{mode === 'rest' ? when(r.hours) : `${Math.round(r.sets * 2) / 2} sets`}</b></li>)}</ul>
        <p class="soft">{mode === 'rest' ? 'An estimate from your sets and how hard they felt. If your body says something else, believe your body.' : 'Studies see the most muscle growth from about ten sets a week. For staying strong and healthy, fewer will do.'} <a href="#/evidence">More about this</a></p></section>
      {help.length > 0 && mode === 'rest' && <section><h2>Good for you today</h2><ul class="grid">{help.map(({ m }) => <li key={m.id}><a class="card move" href={`#/moves/${m.id}`}><Still move={m.id} /><b>{m.name}</b><small>{m.reps[0]} seconds{m.sides === 2 ? ' each side' : ''}</small></a></li>)}</ul></section>}
    </div>
  );
}
