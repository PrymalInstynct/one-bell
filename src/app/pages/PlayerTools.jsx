import { useEffect, useRef, useState } from 'preact/hooks';
import { MOVES } from '../../data/moves.js';
import { upcoming } from '../../engine/player.js';
import { hush, unlock } from '../sound.js';
import { set } from '../state.js';
import { amount, sideName } from '../text.js';
import { Chips, Sheet, Switch, VOICE_DETAILS } from '../ui.jsx';

/** Focus also works in browsers that don't offer full screen for page elements. */
export function useFocus(over) {
  const root = useRef(null), [focus, setFocus] = useState(false);
  useEffect(() => {
    if (over) { setFocus(false); return; }
    const element = root.current;
    const changed = () => { if (document.fullscreenElement !== element) setFocus(false); };
    document.addEventListener('fullscreenchange', changed);
    return () => {
      document.removeEventListener('fullscreenchange', changed);
      if (element && document.fullscreenElement === element) document.exitFullscreen().catch(() => {});
    };
  }, [over]);
  const toggle = () => {
    setFocus(!focus);
    if (!focus) root.current.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement === root.current) document.exitFullscreen().catch(() => {});
  };
  return { root, focus, toggle };
}

export function QuickSettings({ device, children, onClose }) {
  const change = patch => {
    unlock();
    if ('voice' in patch || 'voiceDetail' in patch) hush();
    set({ device: { ...device, ...patch } });
  };
  return <Sheet title="Quick settings" onClose={onClose}>
    <div class="quick">
      <p class="soft">Workout paused. Sound and camera choices stay on this device.</p>
      <Switch label="Voice" on={device.voice} onChange={voice => change({ voice })} />
      {device.voice && <Chips label="Voice detail" options={VOICE_DETAILS} value={device.voiceDetail} onPick={voiceDetail => change({ voiceDetail })} />}
      <Switch label="Beeps" on={device.beeps} onChange={beeps => change({ beeps })} />
      <Switch label="Camera" line="Count reps and check form" on={device.camera} onChange={camera => change({ camera })} />
      {children}
      <button type="button" class="btn" onClick={onClose}>Done</button>
    </div>
  </Sheet>;
}

const nextName = s => [MOVES[s.move].name, sideName(s.side, MOVES[s.move])].filter(Boolean).join(', ');

/** Show the same steps as the player, including hand changes. Never list a whole capped block. */
export function Timeline({ state, blocks, focus }) {
  const at = state.list[state.i], working = at.do === 'work' && !state.resting;
  const first = working ? at : upcoming(state);
  if (!first) return null;
  const i = state.list.indexOf(first, state.i);
  const steps = [first];
  for (let n = i + 1; n < state.list.length && steps.length < 4; n++) {
    const s = state.list[n];
    if (s.do === 'work') steps.push(s);
  }
  const next = steps[1];
  return <>
    {focus && <p class="focus-next">{next ? <><b>{working ? 'Next' : 'Then'}</b> {nextName(next)}</> : 'Last exercise'}</p>}
    {!focus && <ol class="timeline" aria-label="Workout timeline">
      {steps.map((s, k) => <li key={k} aria-current={!k && working ? 'step' : undefined}>
        <small>{!k ? working ? 'Now' : 'Up next' : k === 1 && working ? 'Next' : blocks[s.block].name}</small>
        <b>{nextName(s)}</b><span>{amount(s)}</span>
      </li>)}
    </ol>}
  </>;
}
