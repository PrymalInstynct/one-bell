// Everything that can be changed, in one place. What belongs to a person goes with them, the rest stays on this device.
import { useEffect, useState } from 'preact/hooks';
import { MOVES } from '../../data/moves.js';
import { RESTS } from '../../engine/formats.js';
import { GOALS } from '../../engine/generator.js';
import { SKINS, level, xp } from '../../engine/progress.js';
import { LEVELS } from '../../engine/skills.js';
import { cameras, closeCamera, openCamera, why } from '../../eye/camera.js';
import { HELLO, previewLine } from '../../voice/lines.js';
import { calm } from '../figure.jsx';
import { canStayAwake, hush, play, speak, unlock } from '../sound.js';
import { deleteMe, saveMe, say, set, useApp } from '../state.js';
import { UNITS, nearest, weight } from '../text.js';
import { VOICE_DETAILS, Chips, Icon, Rests, Sheet, Switch, Voiceless, go, toggle } from '../ui.jsx';
import { AVOID, DAYS, LEVEL_LINES, TIMES, Weights } from './Welcome.jsx';

const SPEAKERS = [{ id: 'heart', name: 'Heart' }, { id: 'michael', name: 'Michael' }], PACES = [{ id: false, name: 'Normal' }, { id: true, name: 'Slower' }];
const PARTS = { you: 'You', bells: 'Bells', plan: 'Plan', rest: 'Rest', moves: 'Exercises', voice: 'Voice', camera: 'Camera', data: 'Data' };
const jump = id => { const part = document.getElementById(`part-${id}`); part.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); part.querySelector('h2').focus({ preventScroll: true }); };
const Part = ({ id, title, children }) => <section id={`part-${id}`}><h2 tabIndex={-1}>{title}</h2>{children}</section>;
/** Movements with a mark that a tap takes away. Not there when there are none. */
const Marked = ({ title, ids, onPick }) => { const known = ids.filter(id => Object.hasOwn(MOVES, id)); return known.length > 0 && <><h3>{title}</h3><Chips label={`${title}, tap to take it back`} value={known} options={known.map(id => ({ id, name: MOVES[id].name }))} onPick={onPick} /></>; };

export function Settings() {
  const app = useApp(), { me, device } = app, [name, setName] = useState(me.name), [sure, setSure] = useState(false), [version, setVersion] = useState(null), [lenses, setLenses] = useState([]), dev = x => set({ device: { ...app.device, ...x } }), hear = x => { dev(x); speak(previewLine(app.device.voiceDetail)); };
  // Asks right away, so nobody finds out in the middle of a workout that the browser says no. The browser names its cameras only after it said yes.
  const look = () => cameras().then(setLenses, () => {}), camera = async on => { dev({ camera: on }); if (on) try { closeCamera(await openCamera(device.lens)); look(); } catch (e) { dev({ camera: false }); say(why(e)); } };
  useEffect(() => { look(); fetch('/version.json').then(r => r.json()).then(setVersion).catch(() => {}); }, []);
  const bells = kg => { const list = toggle(me.bells, kg).sort((a, b) => a - b); if (list.length) saveMe({ bells: list, bell: list.includes(me.bell) ? me.bell : nearest(list, me.bell) }); };
  const reached = level(xp(app.sessions)).level, skins = SKINS.filter(s => s.level <= reached), flip = key => id => saveMe({ [key]: toggle(me[key], id) });
  return (
    <div class="page settings"><h1>Settings</h1>
      <nav class="chips scroll jump" aria-label="Parts of the settings">{Object.entries(PARTS).map(([id, title]) => <button key={id} type="button" class="chip" onClick={() => jump(id)}>{title}</button>)}</nav>
      <Part id="you" title="You"><label class="ask small">Name<input value={name} maxLength={30} onInput={e => setName(e.currentTarget.value)} onBlur={() => { if (name.trim() && name.trim() !== me.name) saveMe({ name: name.trim() }); else setName(me.name); }} /></label>
        <a class="btn" href="#/who"><Icon name="swap" />Switch user</a>
        {app.profiles.length > 1 && <Switch label="Ask who is training" line="Every time the app starts on this device" on={device.ask} onChange={ask => dev({ ask })} />}</Part>
      <Part id="bells" title="Bells you own"><Weights value={me.bells} unit={me.unit} onPick={bells} />{me.bells.length > 1 && <><h3>Usual bell</h3><Chips label="Usual bell" value={me.bell} options={me.bells.map(b => ({ id: b, name: weight(b, me.unit) }))} onPick={bell => saveMe({ bell })} /></>}
        <h3>Unit</h3><Chips label="Unit" value={me.unit} options={UNITS} onPick={unit => saveMe({ unit })} />
        {skins.length > 1 && <><h3>Look of the bell</h3><Chips label="Look of the bell" value={me.skin} options={skins} onPick={skin => saveMe({ skin })} /></>}</Part>
      <Part id="plan" title="Your plan"><h3>Goal</h3><Chips label="Goal" value={me.goal} options={Object.entries(GOALS).map(([id, g]) => ({ id, name: g.name }))} onPick={goal => saveMe({ goal })} /><h3>Days a week</h3><Chips label="Days a week" value={me.days} options={DAYS} onPick={days => saveMe({ days })} /><h3>Usual length</h3><Chips label="Usual length" value={me.minutes} options={TIMES} onPick={minutes => { saveMe({ minutes }); set({ day: null }); }} />
        <h3>Experience</h3><Chips label="Experience" value={me.level} options={Object.entries(LEVELS).map(([id, l]) => ({ id, name: l.name }))} onPick={level => saveMe({ level })} /><p class="soft">{LEVEL_LINES[me.level]}</p></Part>
      <Part id="rest" title="Rest"><Rests kinds={Object.keys(RESTS)} value={me.rest} onPick={(kind, seconds) => saveMe({ rest: { ...me.rest, [kind]: seconds } })} /><p class="soft">Every workout starts with these, and you can change them for one workout before you start it or while you train. Auto lets the workout decide. The short rests in “20 on, 10 off” and workouts on a clock stay as they are.</p></Part>
      <Part id="moves" title="Exercises"><h3>Handle with care</h3><Chips label="Handle with care" value={me.avoid} options={AVOID} onPick={flip('avoid')} />
        <Marked title="Moves you left out" ids={me.hidden} onPick={flip('hidden')} /><Marked title="Moves you want more often" ids={me.liked} onPick={flip('liked')} /><Marked title="Moves you knew already" ids={me.knows} onPick={flip('knows')} />
        <p class="soft">To like a move or leave it out, open it in <a href="#/moves">Moves</a>.</p></Part>
      <Part id="voice" title="Voice and sounds"><p class="soft">Only for this device, whoever is training.</p><Switch label="Voice" line="Announces the next exercise" on={device.voice} onChange={voice => { dev({ voice }); if (voice) speak(HELLO); else hush(); }} />
        {device.voice && <><h3>Voice detail</h3><Chips label="Voice detail" value={VOICE_DETAILS.some(d => d.id === device.voiceDetail) ? device.voiceDetail : 'standard'} options={VOICE_DETAILS} onPick={voiceDetail => hear({ voiceDetail })} /><p class="soft">Minimal keeps timing, exercise changes and form corrections. Standard adds tips and camera counts. Detailed repeats tips and adds more technique cues.</p><h3>Who speaks</h3><Chips label="Who speaks" value={device.speaker} options={SPEAKERS} onPick={speaker => hear({ speaker })} /><h3>How fast</h3><Chips label="How fast" value={device.slow} options={PACES} onPick={slow => hear({ slow })} /><button type="button" class="btn quiet" onClick={() => speak(previewLine(device.voiceDetail))}><Icon name="sound" />Hear it</button></>}<Voiceless />
        <Switch label="Beeps" line="Countdown and start signals" on={device.beeps} onChange={beeps => { dev({ beeps }); if (beeps) { unlock(); setTimeout(() => play('go'), 80); } }} /><Switch label="Vibration" on={device.buzz} onChange={buzz => dev({ buzz })} /></Part>
      <Part id="camera" title="Camera and screen"><p class="soft">Only for this device, whoever is training.</p><Switch label="Camera" line="Counts your reps and watches your form. The picture never leaves this device." on={device.camera} onChange={camera} />
        {device.camera && <>{lenses.length > 1 && <><h3>Which camera</h3><Chips label="Which camera" value={lenses.some(l => l.id === device.lens) ? device.lens : lenses[0].id} options={lenses} onPick={lens => dev({ lens })} /></>}<a class="btn quiet" href="#/watch/goblet-squat"><Icon name="camera" />Try it with a squat</a></>}
        <Switch label="Slides instead of motion" line="Shows positions one after another" on={device.motion === 'less'} onChange={less => dev({ motion: less ? 'less' : 'auto' })} />{!canStayAwake() && <p class="soft">This browser can’t keep the screen on. Open the app through its https address, or turn off the screen lock while you train.</p>}</Part>
      <Part id="data" title="Your data"><p class="soft">It stays on this server. Nobody needs a password here, so everyone in your network can see it.</p><div class="row"><a class="btn quiet" href={`/api/profiles/${me.id}/export`} download>Download everything</a><button type="button" class="btn quiet" onClick={() => setSure(true)}>Delete {me.name}</button></div></Part>
      <p class="foot"><a href="#/evidence">What all this is based on</a>{version && <span>Version {version.version}</span>}</p>
      {sure && <Sheet title={`Delete ${me.name}?`} onClose={() => setSure(false)}><p>All {app.sessions.length} workouts, badges and records go too. This can’t be undone. Download your data first if you may want it back.</p><div class="stack"><button type="button" class="btn quiet" onClick={() => setSure(false)}>Keep it</button><button type="button" class="btn danger" onClick={() => { deleteMe(); go(''); }}>Delete for good</button></div></Sheet>}
    </div>
  );
}
