import { render } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import '@fontsource-variable/archivo/wdth.css';
import './style.css';
import { warmVoice } from './sound.js';
import { app as now, asks, load, set, useApp } from './state.js';
import { Icon, path, useRoute } from './ui.jsx';
import { Welcome } from './pages/Welcome.jsx';
import { Today } from './pages/Today.jsx';
import { Workout } from './pages/Workout.jsx';
import { Play } from './pages/Play.jsx';
import { Result } from './pages/Finish.jsx';
import { Move, Moves } from './pages/Moves.jsx';
import { Body } from './pages/Body.jsx';
import { Progress } from './pages/Progress.jsx';
import { Evidence } from './pages/Evidence.jsx';
import { Settings } from './pages/Settings.jsx';
import { Watch } from './pages/Watch.jsx';

const TABS = [['', 'Today', 'bell'], ['moves', 'Moves', 'moves'], ['body', 'Body', 'body'], ['progress', 'Progress', 'chart'], ['settings', 'Settings', 'gear']];
const PAGES = { '': Today, workout: Workout, result: Result, moves: Moves, body: Body, progress: Progress, evidence: Evidence, settings: Settings, watch: Watch };
const TITLES = { workout: 'Your workout', result: 'Done', moves: 'Moves', body: 'Body', progress: 'Progress', evidence: 'The evidence', settings: 'Settings', watch: 'In front of the camera', play: 'Training', who: 'Who’s lifting?' };

function App() {
  const app = useApp(), [page, id] = useRoute(), main = useRef(), first = useRef(true);
  useEffect(() => { document.title = Object.hasOwn(TITLES, page) ? `${TITLES[page]} · One Bell` : 'One Bell'; scrollTo(0, 0); if (first.current) first.current = false; else main.current?.focus({ preventScroll: true }); }, [page, id]);
  if (!app.ready) return <div class="loading"><Icon name="bell" /><p>Loading</p></div>;
  if (!app.me || page === 'who') return <><Welcome /><Toast text={app.toast} /></>;
  if (page === 'play' && app.workout) return <><Play key={app.workout.seed + app.workout.picks.join()} /><Toast text={app.toast} /></>;
  const Page = page === 'moves' && id ? Move : (Object.hasOwn(PAGES, page) ? PAGES[page] : Today);
  return (
    <div class="shell">
      <nav class="tabs" aria-label="Main">{TABS.map(([to, name, icon]) => <a key={to} href={`#/${to}`} aria-current={(page || '') === to || (to === '' && ['workout', 'result'].includes(page)) ? 'page' : undefined}><Icon name={icon} />{name}</a>)}</nav>
      <main ref={main} tabIndex={-1}><Page key={id} id={id} />
        {app.offline && <p class="offline" role="status">No connection. {app.queue.length ? 'Your latest changes are safe on this device and will be sent later.' : 'You can still train.'}</p>}
      </main>
      <Toast text={app.toast} />
    </div>
  );
}
const Toast = ({ text }) => <div class="toast" role="status" aria-live="polite">{text && <p>{text}</p>}</div>;

render(<App />, document.getElementById('app'));
// An app that several people share asks first. The last one is a tap away, and nobody is asked in the middle of a workout.
load().then(() => { if (asks() && !(path()[0] === 'play' && now.workout)) location.replace('#/who'); }).catch(e => console.error(e)).then(() => set({ ready: true }));
warmVoice();
