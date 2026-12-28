// One movement in front of the camera, without a workout: to find the right spot and to see what it notices. Nothing is saved.
import { useEffect, useRef, useState } from 'preact/hooks';
import { MOVES } from '../../data/moves.js';
import { chain, chains } from '../../engine/chain.js';
import { cameras } from '../../eye/camera.js';
import { counts, helps, spot, watches } from '../../eye/coach.js';
import { CHECKS, checksFor } from '../../eye/form.js';
import { Chain, Marks, Mirror, Verdict, answer, useCoach, useEye } from '../eye.jsx';
import { awake, hush, speak, unlock } from '../sound.js';
import { set, useApp } from '../state.js';
import { count, fit } from '../text.js';
import { Back, Chips, Icon, Switch, Voiceless } from '../ui.jsx';

export function Watch({ id }) {
  const app = useApp(), m = Object.hasOwn(MOVES, id) ? MOVES[id] : null, fine = !!m && watches(id), [on, setOn] = useState(false), [side, setSide] = useState('R'), [round, setRound] = useState(0), [lenses, setLenses] = useState([]), [, draw] = useState(0);
  const mate = useCoach(), asked = useRef(-Infinity), eye = useEye(on && fine, seen => {
    const events = mate.follow({ key: `${round} ${side}`, move: id, side: m.sides === 2 ? side : null, active: true }, seen), { coach, hint } = mate.now; answer(events, chain(coach.state.marks));
    // Whoever has to step back is too far away to read it.
    if (hint && seen.time - asked.current > 8) { asked.current = seen.time; speak(hint, { wait: true }); }
    draw(n => n + 1);
  }, mate.now);
  useEffect(() => { if (!on) return; awake(true); return () => { awake(false); hush(); }; }, [on]);
  useEffect(() => { if (eye.status === 'on') { cameras().then(setLenses, () => {}); speak(spot(id)); } }, [eye.status, id]);
  if (!fine) return <div class="page"><Back to={m ? `moves/${id}` : 'moves'}>{m ? m.name : 'Moves'}</Back><h1>{m ? 'The camera can’t judge this one' : 'Not found'}</h1></div>;
  const live = eye.status === 'on', { coach, hint, remark } = mate.now, seen = live && coach ? coach.report() : { reps: 0, clean: 0, marks: '', secs: null, cues: {} }, best = Math.max(...chains(seen.marks));
  const note = eye.status === 'failed' ? eye.error : eye.status === 'opening' ? 'Starting the camera' : !live ? 'Put the device where it sees you from head to feet, about three steps away.' : remark?.text ?? hint ?? (seen.reps ? 'I can see you' : spot(id));
  return (
    <div class="page watch-page"><Back to={`moves/${id}`}>{m.name}</Back><div class="heading"><h1 style={fit(m.name)}>{m.name}</h1>{live && <Verdict now={mate.now} />}</div>
      <div class="glass field">{on && eye.status !== 'failed' ? <div class="seen"><Mirror eye={eye} />{live && <Chain run={chain(seen.marks)} />}</div> : <Icon name="camera" />}
        <div class="way" aria-hidden="true"><i style={{ transform: `scaleY(${live ? coach?.state.at ?? 0 : 0})` }} /></div></div>
      <div class="watch-text">
        {counts(id) && <div class="number"><b>{seen.reps}</b><small>{seen.reps === 1 ? 'rep' : 'reps'}{seen.reps > 0 && checksFor(id).length > 0 && `, ${seen.clean} clean`}{seen.secs && <><br />{seen.secs} seconds each</>}{best > 1 && <><br />Best chain: {best}</>}</small></div>}
        {counts(id) && seen.marks && <Marks marks={seen.marks} />}
        <p class="tip say" role="status">{note}</p>
        <div class="row">{on && eye.status !== 'failed' ? <><button type="button" class="btn" onClick={() => setRound(round + 1)}>Start over</button><button type="button" class="btn quiet" onClick={() => setOn(false)}>Stop</button></>
          : <button type="button" class="btn" onClick={() => { unlock(); setOn(false); setTimeout(() => setOn(true), 0); scrollTo({ top: 0, behavior: 'smooth' }); }}><Icon name="camera" />{eye.status === 'failed' ? 'Try again' : 'Start the camera'}</button>}
          {m.sides === 2 && <button type="button" class="btn quiet" onClick={() => setSide(side === 'R' ? 'L' : 'R')}><Icon name="swap" />{side === 'R' ? 'Right side' : 'Left side'}</button>}</div>
        <Voiceless />
        {lenses.length > 1 && <section><h2>Camera</h2><Chips label="Camera" value={app.device.lens ?? lenses[0].id} options={lenses} onPick={lens => set({ device: { ...app.device, lens } })} /></section>}
        {checksFor(id).length === 0 ? <p class="soft">{helps(id)}</p> : <section><h2>What it looks for</h2><p class="soft">{spot(id)}: from there it can see all of this.</p><ul class="did">{checksFor(id).map(c => <li key={c}><span>{CHECKS[c].text}</span>{seen.cues[c] > 0 && <b>{count(seen.cues[c], 'time')}</b>}</li>)}</ul></section>}
        <section><Switch label="Use it in my workouts" line="Counts your sets, moves on when you are done, and speaks up when something slips" on={app.device.camera} onChange={camera => set({ device: { ...app.device, camera } })} />
          <p class="soft">The picture is looked at on this device and never leaves it. Only the numbers of a workout are saved. A camera sees less than a coach: it is off by about ten degrees, so it only speaks up when something is clearly different.</p></section>
      </div>
    </div>
  );
}
