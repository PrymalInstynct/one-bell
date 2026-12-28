// A look at the workout before it starts: swap exercises, choose the bell.
import { useState } from 'preact/hooks';
import { MOVES } from '../../data/moves.js';
import { FORMATS, RESTS, TESTS, total } from '../../engine/formats.js';
import { build, swap } from '../../engine/generator.js';
import { personalBest } from '../../engine/progress.js';
import { heavier } from '../../engine/skills.js';
import { BodyMap, Still } from '../figure.jsx';
import { unlock as sound } from '../sound.js';
import { keepPlay, say, set, useApp } from '../state.js';
import { count, fit, minutes, movesOf, plan, weight } from '../text.js';
import { Back, Chips, Icon, Rests, Switch, go } from '../ui.jsx';

export function Workout() {
  const app = useApp(), { me, sessions, workout: w } = app, [open, setOpen] = useState(false);
  if (!w) return <div class="page"><Back to="">Today</Back><h1>No workout yet</h1><p>Pick one on the Today page.</p></div>;
  const test = TESTS[w.format.replace('test:', '')], f = FORMATS[w.format], change = x => set({ workout: { showPace: w.showPace, ...x, role: w.role } });
  const best = personalBest(sessions, w);
  const replace = id => {
    const next = swap(me, sessions, w, id);
    if (next === w) say('No other exercise fits this spot with your current settings.');
    else change(next);
  };
  const start = () => { sound(); keepPlay(null); go('play'); };
  const up = me.bells.filter(b => b > w.bell).sort((a, b) => a - b)[0], ready = heavier(me, w.bell, sessions), kinds = Object.keys(RESTS).filter(k => w.auto?.[k]);
  return (
    <div class="page preview">
      <header class="field head"><Back to="">Today</Back><h1 style={fit(w.title)}>{w.title}</h1><p class="facts">{minutes(w.seconds)}<i />{f?.name ?? 'Challenge'}<i />{weight(w.bell, me.unit)}</p><p>{f?.line ?? test.line}</p></header>
      <div class="preview-side">
        {(test || w.format === 'density') && <section class="panel best">
          {best ? <Switch label="Beat your best" on={w.showPace !== false} onChange={showPace => change({ ...w, showPace })}
            line={`Your best with ${weight(w.bell, me.unit)} is ${count(best, test ? 'rep' : 'round')}. Show its average pace during this workout.`} />
            : <><h2>Beat your best</h2><p>Save a score with this bell to set your first target for {test ? 'this challenge' : 'these exercises and time'}.</p></>}
        </section>}
        <div class="bodies"><BodyMap angle={0} levels={w.muscles} tag={`w${w.seed}${w.picks.join()}f`} label="Muscles that work, front" /><BodyMap angle={180} levels={w.muscles} tag={`w${w.seed}${w.picks.join()}b`} label="Muscles that work, back" /></div>
        <p class="why">{w.why}</p>
        {me.bells.length > 1 && <><h2>Bell</h2><Chips label="Bell" value={w.bell} options={[...me.bells].sort((a, b) => a - b).map(b => ({ id: b, name: weight(b, me.unit) }))} onPick={bell => change(build(me, sessions, { ...w, bell }))} /></>}
        {kinds.length > 0 && <><h2>Rest</h2><Rests kinds={kinds} value={w.chosen} auto={w.auto} lines={f.rests} onPick={(kind, seconds) => change(build(me, sessions, { ...w, rest: { ...w.rest, [kind]: seconds } }))} /><p class="soft">Only for this workout. <a href="#/settings">Settings</a> has your usual rest. With longer rests you may get fewer rounds, so the workout still fits your time.</p></>}
        {f?.clock && <><h2>Rest</h2><p class="soft">{f.clock}</p></>}
        {ready && <p class="hint">{up ? `You reach the top of your rep targets with ${weight(w.bell, me.unit)}. Try ${weight(up, me.unit)} for a few exercises.` : `You reach the top of your rep targets with ${weight(w.bell, me.unit)}. Lower the bell in three slow counts, or think about the next size.`}</p>}
        {f && <p class="soft">{f.about}</p>}
      </div>
      <div class="blocks">{w.blocks.filter(b => b.steps.length).map((b, i) => b.kind === 'main'
        ? <section key={i} class="block main"><h2>{b.name}<small>{minutes(b.cap ?? total(b.steps))}{b.steps[0].rounds > 1 && !b.cap && w.format !== 'cards' ? `, ${b.steps[0].rounds} rounds` : ''}</small></h2>
          <ul>{movesOf(b).map(id => <li key={id}><a href={`#/moves/${id}`}><Still move={id} bell={w.bell} /><span><b>{MOVES[id].name}</b>{plan(b, id)}</span></a>{w.picks.includes(id) && !b.test && <button type="button" class="round" aria-label={`Swap ${MOVES[id].name}`} title="Swap" onClick={() => replace(id)}><Icon name="swap" /></button>}</li>)}</ul></section>
        : <section key={i} class="block"><button type="button" class="fold" aria-expanded={open === i} onClick={() => setOpen(open === i ? false : i)}><h2>{b.name}<small>{minutes(total(b.steps))}</small></h2><Icon name={open === i ? 'minus' : 'plus'} /></button>
          {open === i ? <ul>{movesOf(b).map(id => <li key={id}><a href={`#/moves/${id}`}><Still move={id} bell={w.bell} /><span><b>{MOVES[id].name}</b>{plan(b, id)}</span></a></li>)}</ul> : <p>{movesOf(b).map(id => MOVES[id].name).join(', ')}</p>}</section>)}</div>
      <div class="sticky"><button type="button" class="btn big" onClick={start}><Icon name="play" fill />Start</button></div>
    </div>
  );
}
