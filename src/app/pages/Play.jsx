// The player. Readable from across the room: dark with a banner and a figure that stands still is a pause, everything else is work. The big number says how much.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { MOVES } from '../../data/moves.js';
import { FORMATS } from '../../engine/formats.js';
import { bonus, chain, chains, news } from '../../engine/chain.js';
import { back, breath, canStretch, direct, done, end, limit, marks, paceFor, progress, rests, saw, setRest, skip, start, stretch, summary, tick, upcoming } from '../../engine/player.js';
import { personalBest } from '../../engine/progress.js';
import { counts, spot, watches } from '../../eye/coach.js';
import { GO, MOVE, PART, ahead, announce, inARow, voiceLine } from '../../voice/lines.js';
import { Chain, Marks, Mirror, Verdict, answer, useCoach, useEye } from '../eye.jsx';
import { Demo } from '../figure.jsx';
import { awake, buzz, hush, play as sound, speak, unlock } from '../sound.js';
import { keepPlay, set, useApp } from '../state.js';
import { amount, clock, count, sideName, weight } from '../text.js';
import { Icon, Rests, Sheet, go } from '../ui.jsx';
import { QuickSettings, Timeline, useFocus } from './PlayerTools.jsx';
import { Finish } from './Finish.jsx';

const RED = new Set(['♥', '♦']);
const same = (a, b) => a && b && a.seed === b.seed && a.bell === b.bell && a.minutes === b.minutes && a.picks.join() === b.picks.join() && JSON.stringify(a.chosen) === JSON.stringify(b.chosen);

export function Play() {
  const app = useApp(), w = app.workout, state = useRef(null), [, draw] = useState(0), [leaving, setLeaving] = useState(false), [timing, setTiming] = useState(null);
  const best = useMemo(() => personalBest(app.sessions, w), [app.sessions, w]);
  state.current ??= same(app.play?.workout, w) ? { ...app.play, paused: !app.play.over } : { ...start(w), workout: w };
  const s = state.current, step = s.list[s.i], block = w.blocks[step.block], next = upcoming(s);

  const { root, focus, toggle } = useFocus(s.over), [compare, setCompare] = useState(true);

  /** Where to stand for the camera, once per movement. */
  const placed = useRef(null), stand = s => { if (!app.device.camera || !s || s.soft || !watches(s.move) || placed.current === s.move) return ''; placed.current = s.move; return `${spot(s.move)}.`; };
  const heard = useRef(new Set());
  /** Clean repetitions in a row are said when a rest begins, and only in one with room for it. */
  const told = useRef(marks(s).length), streak = now => {
    if (limit(now.list[now.i]) - now.t < 8) return ''; const all = marks(now), n = news(all, Math.min(told.current, all.length)); told.current = all.length;
    return n ? voiceLine(app.device.voiceDetail, 'streak', `${inARow(n)}.`) : '';
  };
  const tell = events => {
    const now = state.current, at = now.list[now.i], coming = ahead(now), words = e => announce(e, now, w.blocks, e === 'ready' || e === 'rest' ? stand(coming) : '');
    for (const e of events) {
      if (e === 'count') { sound('count'); buzz(30); }
      if (e === 'go') {
        sound('go'); buzz([60, 40, 60]);
        const m = MOVES[at.move];
        if (direct(now) || m.phases) speak(voiceLine(app.device.voiceDetail, 'essential', words(e), !m.phases ? m.say[0] : ''));
        else {
          const tip = m.say.length && (!heard.current.has(at.move) || app.device.voiceDetail === 'detailed') ? voiceLine(app.device.voiceDetail, 'guidance', m.say[0], m.say[1]) : ''; heard.current.add(at.move);
          speak(`${GO} ${tip}`.trim(), { varied: true }); // the start matters more than whatever is still being said
        }
      }
      if (e === 'breath') { if (breath(at, now.t).n === 1) { if (!app.device.voice) sound('count'); buzz(30); } speak(words(e)); }
      if (e === 'ready' && !events.includes('cap')) { if (at.section) { sound('section'); buzz([120, 80, 120, 80, 300]); } else if (at.shift) { sound('rest'); buzz(120); } speak(`${streak(now)} ${words(e)}`.trim()); }
      if (e === 'rest') { sound('rest'); buzz(120); speak(`${streak(now)} ${words(e)}`.trim()); }
      if (e === 'half' || e === 'minute') { sound('count'); speak(voiceLine(app.device.voiceDetail, e === 'half' ? 'half' : 'essential', words(e), e === 'half' ? MOVES[at.move].say[2] : '')); }
      if (e === 'togo' && !events.includes('ready') && !events.includes('go')) { sound('count'); speak(words(e)); }
      if (e === 'cap') { sound('bell'); speak([words(e), events.includes('ready') ? `${streak(now)} ${words('ready')}` : ''].filter(Boolean).join(' ')); }
      if (e === 'end') { if (!events.includes('cap')) { sound('bell'); hush(); if (now.log.length) speak(words(e)); } buzz([100, 60, 200]); }
      if (e === 'asleep') { hush(); speak('Paused'); }
    }
  };
  // The camera: it counts, speaks up when the form slips, and ends a set when the last repetition is done.
  const mate = useCoach(), asked = useRef(-1), gain = useRef({}), look = seen => {
    const now = state.current, at = now.list[now.i], work = at.do === 'work' && !now.resting, next = work ? at : upcoming(now);
    if (now.over || now.paused || !next) return;
    const events = mate.follow({ key: `${now.i} ${work} ${now.log.length}`, move: next.move, side: next.side, active: work && !at.soft }, seen);
    if (mate.now.hint && next.do === 'work' && !next.soft && watches(next.move) && asked.current !== now.i && work) { asked.current = now.i; speak(mate.now.hint, { wait: true }); }
    if (!mate.now.coach) return;
    if (events.length) {
      state.current = saw(now, mate.now.coach.report()); const [was, is] = [now, state.current].map(marks);
      gain.current = { key: mate.now.verdict?.key, points: bonus(chains(is)) - bonus(chains(was)) }; answer(events, chain(is), at.reps); draw(n => n + 1);
    }
    if (at.reps && mate.now.coach.over(at.reps, seen.time)) act(done);
  }, eye = useEye(app.device.camera && !s.over, look, mate.now), sees = eye.status === 'on';
  // Only a camera that works needs a countdown before every change.
  const counted = useRef(false), current = () => ({ ...state.current, camera: counted.current }); counted.current = app.device.camera && eye.status !== 'failed';
  const act = f => { unlock(); mate.reset(); const r = f(current()); state.current = r.state; keepPlay(state.current); tell(r.events); draw(n => n + 1); };
  const pause = on => {
    unlock();
    state.current = { ...state.current, paused: on ?? !state.current.paused };
    keepPlay(state.current);
    speak(state.current.paused ? 'Paused' : announce('resume', state.current, w.blocks));
    draw(n => n + 1);
  };
  const extend = () => {
    const now = state.current, rest = now.list[now.i];
    if (rest.do !== 'rest') return;
    const list = now.list.with(now.i, { ...rest, seconds: rest.seconds + 15 });
    state.current = { ...now, list }; keepPlay(state.current); draw(n => n + 1);
  };
  const main = () => { const now = state.current; if (now.over) return; if (now.paused) return pause(false); act(done); };

  useEffect(() => {
    awake(true); let last = performance.now();
    if (s.i === 0 && s.t === 0 && !s.paused) tell(['ready']);
    const run = setInterval(() => {
      const t = performance.now(), dt = (t - last) / 1000, was = current(); last = t;
      if (was.over || was.paused) return;
      const r = tick(was, dt); state.current = r.state;
      if (r.events.length || r.state.i !== was.i) { keepPlay(state.current); tell(r.events); }
      draw(n => n + 1);
    }, 100);
    const save = () => { if (app.workout === w) keepPlay(state.current); }, key = e => { if (state.current.over || document.querySelector('.play dialog[open]') || e.repeat || e.target.closest?.('dialog, button, input, select')) return; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); const now = state.current, at = now.list[now.i]; if (at.do === 'work' && !at.reps && !now.resting) pause(); else main(); } if (e.key === 'p') pause(); if (e.key === 'ArrowRight') act(skip); if (e.key === 'ArrowLeft') act(back); };
    addEventListener('pagehide', save); addEventListener('keydown', key);
    return () => { clearInterval(run); save(); removeEventListener('pagehide', save); removeEventListener('keydown', key); awake(false); hush(); };
  }, []);

  if (s.over) return <Finish state={s} workout={w} onBack={() => act(back)} />;
  const working = step.do === 'work' && !s.resting, shown = working ? step : next ?? step, m = MOVES[shown.move], soft = !!shown.soft;
  const max = working && step.window && step.seconds ? step.seconds : limit(step), left = max === null ? null : max - s.t, cap = s.caps[step.block], phase = working ? (soft ? 'soft' : 'work') : step.section ? 'section' : step.do === 'ready' && !step.shift ? 'ready' : 'rest', todo = !working && MOVE[step.shift];
  // Every pause says what it is in the same place, however short, and the last seconds of it call for the bell.
  const banner = s.paused ? 'Paused' : working ? null : phase === 'ready' || left <= 5 ? 'Get ready' : 'Rest';
  const round = shown.rounds > 1 ? `${w.format === 'cards' ? 'Card' : 'Round'} ${shown.round} of ${shown.rounds}` : shown.round && block.cap ? `Round ${shown.round}` : null, total = cap && !step.section;
  const air = working ? breath(step, s.t) : null, cue = m.frames.filter(f => f.cue), tip = air ? m.frames[air.frame].cue : step.do === 'work' ? cue[Math.floor(s.t / 7) % cue.length]?.cue : cue[0]?.cue;
  const open = Object.keys(rests(s)), change = quick => { setTiming({ on: s.paused, quick }); if (!s.paused) pause(true); };
  const closeSettings = () => { setTiming(null); if (!timing.on) pause(false); };
  const restChoices = timing && open.length > 0 && <>
    <Rests kinds={open} value={s.rest} auto={rests(s)} lines={FORMATS[w.format]?.rests} none="Planned" onPick={(kind, seconds) => { state.current = setRest(state.current, kind, seconds); keepPlay(state.current); draw(n => n + 1); }} />
    <p class="soft">Rest changes apply from here on, just for this workout.</p>
  </>;
  const parts = progress(s, w.blocks), leave = () => { set({ play: state.current }); go(''); };
  // With the camera the big number counts up; without it, it says how many to do.
  const counting = sees && working && !soft && counts(step.move), n = s.eye?.reps ?? 0, live = counting && step.reps && (n > 0 || mate.now.sight === 'ok'), run = sees ? chain(marks(s)) : 0;
  const watched = sees && !soft && watches(shown.move), say = !app.device.camera || s.paused ? null : eye.status === 'failed' ? eye.error : eye.status === 'opening' ? 'Starting the camera' : !watched ? null : mate.now.remark?.text ?? mate.now.hint ?? (working ? (counting ? null : 'Count this one yourself') : spot(shown.move));
  const long = left >= 100 || (working && max >= 60), pace = paceFor(s, w, best);
  const level = air ? air.full : cap && working ? 1 - s.inBlock / cap : max !== null ? left / max : 1;
  return (
    <main ref={root} class="play" data-focus={focus} data-compare={sees && compare} data-phase={phase} data-paused={s.paused}>
      <div class="level" style={{ transform: `scaleY(${Math.max(0, Math.min(1, level))})` }} />
      <header><button type="button" class="btn small end" onClick={() => { pause(true); setLeaving(true); }}>End</button>
        <div class="parts" role="img" aria-label={`Part ${step.block + 1} of ${w.blocks.length}: ${block.name}`}>{w.blocks.map((b, i) => <span key={i} style={{ flexGrow: Math.max(1, Math.sqrt(b.steps.length)) }}><i style={{ transform: `scaleX(${parts[i]})` }} /></span>)}</div>
        {open.length > 0 && <button type="button" class="round timer-control" aria-label="Change the rests" onClick={() => change(false)}><Icon name="timer" /></button>}
        <button type="button" class="round" aria-label={app.device.camera ? 'Turn the camera off' : 'Count with the camera'} onClick={() => { unlock(); set({ device: { ...app.device, camera: !app.device.camera } }); }}><Icon name={app.device.camera ? 'camera' : 'blind'} /></button>
        <button type="button" class="round" aria-label={app.device.voice ? 'Turn the voice off' : 'Turn the voice on'} onClick={() => { hush(); set({ device: { ...app.device, voice: !app.device.voice } }); }}><Icon name={app.device.voice ? 'sound' : 'mute'} /></button>
        {sees && <button type="button" class="round compare" aria-label="Side-by-side camera" aria-pressed={compare} title="Side-by-side camera" onClick={() => setCompare(!compare)}><Icon name="compare" /></button>}
        <button type="button" class="round quick-toggle" aria-label="Quick settings" onClick={() => change(true)}><Icon name="gear" /></button>
        <button type="button" class="round focus-toggle" aria-label={focus ? 'Exit focus mode' : 'Enter focus mode'} title={focus ? 'Exit focus mode' : 'Enter focus mode'} onClick={toggle}><Icon name={focus ? 'shrink' : 'focus'} /></button>
      </header>
      <Demo class="stage" move={shown.move} side={shown.side ?? undefined} bell={w.bell} dark={!working} frame={working ? null : m.cover} playing={!s.paused} clock={m.phases ? (working ? s.t : 0) : null} sparing={app.device.camera && eye.status !== 'failed'}>
        {shown.card && working && <div key={s.i} class={`playing-card ${RED.has(shown.card.suit) ? 'red' : ''}`}><b>{shown.card.face}</b><span>{shown.card.suit}</span></div>}
        {app.device.camera && eye.status !== 'failed' && <Mirror eye={eye} />}
        {!s.paused && <Chain run={run} />}
      </Demo>
      {banner && <div class="banner" key={`${s.i} ${banner}`}><b style={{ '--len': banner.length }}>{banner}</b>{!working && !s.paused && (step.section ? <p>{PART[step.section.from].over}. Next: {PART[step.section.to].name}</p> : todo && <p>{todo}</p>)}</div>}
      <section class="now">
        <div class="heading">
        <p class="phase">{working ? [round ?? (step.note ? null : block.name), step.note].filter(Boolean).join(', ') : <><b>{s.i === 0 ? 'First' : 'Next'}</b>{round && !step.section && ` · ${round}`}</>}</p>
        <h1>{m.name}</h1>
        <p class="side">{[sideName(shown.side, m), !working && amount(shown), m.kind === 'lift' && !soft && weight(w.bell, app.me.unit)].filter(Boolean).join(', ')}</p>
        {sees && !s.paused && <Verdict now={mate.now} gain={gain.current.key === mate.now.verdict?.key ? gain.current.points : 0} />}
        </div>
        <div class={air ? 'number word' : live ? 'number live' : working && step.count ? 'number challenge' : 'number'} aria-live="off">{air ? <><b>{air.say}</b><small>{air.n}</small></> : live ? <><b>{n}</b><small>of {step.reps}</small></> : working && step.reps ? <><b>{step.reps}</b><small>{step.reps === 1 ? 'rep' : 'reps'}</small></> : left !== null ? <><b>{long ? clock(left) : Math.max(0, Math.ceil(left - 0.02))}</b><small>{long ? 'left' : 'seconds'}</small></> : null}</div>
        {counting && <Marks marks={s.eye?.marks ?? ''} target={step.reps} />}
        {air ? <p class="cap">{clock(left)} left</p> : total ? <p class="cap total"><b>{clock(cap - s.inBlock)}</b> left</p> : step.window && working && step.reps ? <p class="cap">{clock(left)} in this minute</p> : counting && !step.reps && n > 0 && !pace ? <p class="cap">{count(n, 'rep')} so far</p> : null}
        {pace && <Pace pace={pace} />}
        {!working && step.do === 'rest' && open.length > 0 && <button type="button" class="btn small quiet longer" onClick={() => change(false)}>Change rest times</button>}
        <p class={say ? 'tip say' : 'tip'} role={say ? 'status' : undefined}>{say ?? tip}</p>
      </section>
      <footer>
        <button type="button" class="round" aria-label="Back" onClick={() => act(back)}><Icon name="back" /></button>
        {working && !step.reps ? <button type="button" class="btn big" onClick={() => pause()}><Icon name={s.paused ? 'play' : 'pause'} fill={s.paused} />{s.paused ? 'Go on' : 'Pause'}</button>
          : <button type="button" class="btn big" onClick={main}>{s.paused ? <><Icon name="play" fill />Go on</> : working ? <><Icon name="check" />Done</> : 'Start now'}</button>}
        {!working && step.do === 'rest' && !s.paused ? <button type="button" class="round text" onClick={extend}>+15</button>
          : <button type="button" class="round" aria-label="Skip" onClick={() => act(skip)}><Icon name="next" /></button>}
      </footer>
      <Timeline state={s} blocks={w.blocks} focus={focus} />
      {leaving && <Leave state={s} workout={w} onClose={() => setLeaving(false)} onStay={() => { setLeaving(false); pause(false); }} onBreak={leave}
        onSave={() => { setLeaving(false); act(end); }} onStretch={() => { setLeaving(false); act(x => stretch(x, w.blocks)); }} />}
      {timing && (timing.quick
        ? <QuickSettings device={app.device} onClose={closeSettings}>{restChoices && <><h3>Rest times</h3>{restChoices}</>}</QuickSettings>
        : <Sheet title="Rest times" onClose={closeSettings}>{restChoices}</Sheet>)}
    </main>
  );
}

function Pace({ pace: { score, target, delta, rounds } }) {
  const unit = rounds ? 'round' : 'rep';
  const status = delta === null ? `Best pace · ${count(target, unit)} by now`
    : delta === 0 ? 'On best pace' : `${Math.abs(delta)} ${delta > 0 ? 'ahead of' : 'behind'} best pace`;
  return <p class="pace">{score !== null && <b>{count(score, unit)} · </b>}{status}</p>;
}

/** The ways out. Says what will be saved, so nobody has to fear for it. */
function Leave({ state, workout, onClose, onStay, onSave, onStretch, onBreak }) {
  const step = state.list[state.i], ended = end(state).state, s = summary(ended, workout), some = s.items.length > 0 || s.warmed || s.stretched, reps = s.items.reduce((n, i) => n + i.reps, 0);
  const lost = step.do === 'work' && !step.soft && !state.resting && ended.log.length === state.log.length;
  const facts = [s.items.length ? count(s.items.length, 'exercise') : s.warmed && 'the warm-up', reps > 0 && count(reps, 'rep')].filter(Boolean).join(', ');
  return <Sheet title="End the workout?" onClose={onClose}>
    <p>{some ? `Done so far: ${facts || 'the stretches'}. It goes into your history like any other workout.` : 'There is nothing to save yet: no set is finished.'}{lost && ' The set you are in is not finished and does not count.'}</p>
    <div class="stack">{some && <button type="button" class="btn" onClick={onSave}>End and save</button>}
      {canStretch(state, workout.blocks) && <button type="button" class="btn quiet" onClick={onStretch}>Skip to stretching</button>}
      <button type="button" class={some ? 'btn quiet' : 'btn'} onClick={onStay}>Keep going</button>
      <button type="button" class="btn quiet" onClick={onBreak}>Take a break, go on later today</button>
      <button type="button" class="btn quiet" onClick={() => { set({ play: null, workout: null }); go(''); }}>Throw it away</button></div></Sheet>;
}
