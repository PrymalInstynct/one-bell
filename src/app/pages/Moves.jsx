// The library, and one movement in detail.
import { useState } from 'preact/hooks';
import { SOURCES } from '../../data/evidence.js';
import { MOVES, list } from '../../data/moves.js';
import { MUSCLES } from '../../engine/recovery.js';
import { helps, watches } from '../../eye/coach.js';
import { PRACTICE, careful, practice, target, unlock } from '../../engine/skills.js';
import { Demo, Still, calm } from '../figure.jsx';
import { saveMe, useApp } from '../state.js';
import { count, fit } from '../text.js';
import { Back, Chips, Icon, toggle } from '../ui.jsx';

export const PATTERNS = { all: 'All', hinge: 'Hinge', squat: 'Squat', push: 'Push', pull: 'Pull', carry: 'Carry', core: 'Core', skill: 'Skills', warmup: 'Warm-up', stretch: 'Stretch' };
let kept = { filter: 'all', find: '' };
export function Moves() {
  const { me, sessions } = useApp(), [filter, setFilter] = useState(kept.filter), [find, setFind] = useState(kept.find), done = practice(sessions);
  kept = { filter, find };
  const all = filter === 'all' ? list('lift') : Object.values(MOVES).filter(m => m.pattern === filter), text = find.trim().toLowerCase();
  const shown = (text ? Object.values(MOVES) : all).filter(m => !text || m.name.toLowerCase().includes(text) || Object.keys(m.muscles).some(k => m.muscles[k] >= 0.6 && MUSCLES[k].toLowerCase().includes(text)));
  const groups = [[true, ''], [false, 'Still closed']].map(([open, title]) => [title, shown.filter(m => unlock(m.id, me, done).open === open).sort((a, b) => a.tier - b.tier)]);
  return (
    <div class="page moves"><h1>Moves</h1>
      <input class="search" type="search" placeholder="Search by name or muscle" aria-label="Search by name or muscle" value={find} onInput={e => setFind(e.currentTarget.value)} />
      {!text && <Chips label="Kind of movement" class="scroll" value={filter} options={Object.entries(PATTERNS).map(([id, name]) => ({ id, name }))} onPick={setFilter} />}
      {!shown.length && <p class="soft">Nothing found. Try “glutes” or “press”.</p>}
      {groups.map(([title, moves]) => moves.length > 0 && <section key={title}>{title && <h2>{title}</h2>}<ul class="grid">{moves.map(m => {
        const state = unlock(m.id, me, done), left = state.missing.map(x => `${MOVES[x.id].name} ${x.done}/${PRACTICE}`);
        return <li key={m.id}><a class={`card move ${state.open ? '' : 'closed'}`} href={`#/moves/${m.id}`}><Still move={m.id} /><b>{m.name}</b><small>{!state.open ? left.join(', ') || 'Opens after a few workouts' : me.hidden.includes(m.id) ? 'Left out' : careful(m, me) ? 'Left out, needs care' : done[m.id] ? `Done ${done[m.id] === 1 ? 'once' : `${done[m.id]} times`}` : m.kind === 'lift' ? 'New to you' : m.unit === 'seconds' ? `${m.reps[0]} seconds` : count(m.reps[0], 'rep')}</small>{!state.open && <Icon name="lock" />}{me.liked.includes(m.id) && <Icon name="heart" fill />}</a></li>; })}</ul></section>)}
    </div>
  );
}

export function Move({ id }) {
  const { me, sessions } = useApp(), m = Object.hasOwn(MOVES, id) ? MOVES[id] : null, [side, setSide] = useState('R'), [frame, setFrame] = useState(null), [film, setFilm] = useState(false);
  if (!m) return <div class="page"><Back to="moves">Moves</Back><h1>Not found</h1></div>;
  const done = practice(sessions), state = unlock(id, me, done), aim = target(m, me.bell, sessions).amount, steps = m.frames.map((f, i) => ({ ...f, i })).filter(f => f.title);
  const muscles = Object.entries(m.muscles).sort((a, b) => b[1] - a[1]), each = m.sides === 2 ? ' each side' : '';
  const flip = key => saveMe({ [key]: toggle(me[key], id) });
  return (
    <div class="page move-page">
      <header class="field head"><Back to="moves">Moves</Back><h1 style={fit(m.name)}>{m.name}</h1><p>{m.why}</p></header>
      <Demo class="field poster" move={id} side={side === 'L' ? 'L' : undefined} frame={frame}>
        <div class="tools" onPointerDown={e => e.stopPropagation()}>
          {(frame !== null || calm()) && <button type="button" class="chip" onClick={() => setFrame(null)}><Icon name="play" fill />Play</button>}
          {m.sides === 2 && <button type="button" class="chip" onClick={() => setSide(side === 'R' ? 'L' : 'R')}><Icon name="swap" />{side === 'R' ? 'Right side' : 'Left side'}</button>}
        </div><p class="turn">Drag to look around</p></Demo>
      <div class="move-text">
        {!state.open && <section class="panel closed"><h2><Icon name="lock" /> Not in your workouts yet</h2><p>{state.missing.length ? `First get comfortable with ${state.missing.map(x => `${MOVES[x.id].name.toLowerCase()} (${x.done} of ${PRACTICE})`).join(' and ')}.` : 'It opens after your first few workouts.'}</p><button type="button" class="btn small" onClick={() => flip('knows')}>I know this one already</button></section>}
        {state.open && careful(m, me) && <section class="panel closed"><h2>Left out of your workouts</h2><p>It asks a lot of something you want to be careful with. You can change that in <a href="#/settings">Settings</a>.</p></section>}
        <section><h2>Step by step</h2><ol class="steps">{steps.map((f, n) => <li key={f.i}><button type="button" aria-pressed={frame === f.i} onClick={() => setFrame(frame === f.i ? null : f.i)}><Still move={id} side={side === 'L' ? 'L' : undefined} frame={f.i} /><span><b>{n + 1}. {f.title}</b>{f.cue}</span></button></li>)}</ol></section>
        {watches(id) && <section class="panel"><h2>Try it in front of the camera</h2><p>{helps(id)} The picture never leaves this device.</p><a class="btn small" href={`#/watch/${id}`}><Icon name="camera" />Try it</a></section>}
        {m.faults.length > 0 && <section><h2>If it feels wrong</h2><dl class="faults">{m.faults.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></section>}
        <section><h2>On film</h2>{film ? <iframe class="film" src={`https://www.youtube-nocookie.com/embed/${m.video.id}?autoplay=1&rel=0`} title={m.video.title} referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          : <button type="button" class="film-off" onClick={() => setFilm(true)}><Icon name="play" fill /><span><b>{m.video.title}</b>{m.video.channel} on YouTube. Loads when you tap.</span></button>}
          <p class="soft"><a href={`https://www.youtube.com/watch?v=${m.video.id}`} target="_blank" rel="noreferrer">Open on YouTube</a></p></section>
        <section><h2>Muscles</h2><ul class="muscles">{muscles.map(([k, x]) => <li key={k} class={x >= 0.7 ? 'main' : ''}>{MUSCLES[k]}</li>)}</ul>
          <p>{m.kind === 'lift' ? `Your target with this bell: ${m.unit === 'seconds' ? `${aim} seconds` : count(aim, 'rep')}${each}.` : `${m.unit === 'seconds' ? `${m.reps[0]} to ${m.reps[1]} seconds` : `${m.reps[0]} to ${m.reps[1]} reps`}${each}.`}{done[id] ? ` You did it in ${count(done[id], 'workout')}.` : ''}</p>
          {m.cite?.map(c => <p key={c} class="soft">Studied in <a href={SOURCES[c].url} target="_blank" rel="noreferrer">{SOURCES[c].by}, {SOURCES[c].year}</a></p>)}</section>
        {m.kind === 'lift' && <div class="row"><button type="button" class="btn quiet" aria-pressed={me.liked.includes(id)} onClick={() => flip('liked')}><Icon name="heart" fill={me.liked.includes(id)} />{me.liked.includes(id) ? 'Liked, comes up more often' : 'Show me more often'}</button>
          <button type="button" class="btn quiet" aria-pressed={me.hidden.includes(id)} onClick={() => flip('hidden')}>{me.hidden.includes(id) ? 'Left out. Bring it back' : 'Leave it out'}</button></div>}
      </div>
    </div>
  );
}
