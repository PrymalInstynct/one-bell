import { CLAIMS, COACHES, SOURCES } from '../../data/evidence.js';
import { Back } from '../ui.jsx';

export function Evidence() {
  const used = [...new Set(CLAIMS.flatMap(g => g.items.flatMap(i => i.from)))], all = [...used, ...Object.keys(SOURCES).filter(k => !used.includes(k))], number = id => all.indexOf(id) + 1;
  const jump = (e, id) => { e.preventDefault(); const el = document.getElementById(`s-${id}`); el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); };
  return (
    <div class="page evidence"><Back to="">Today</Back><h1>What this is based on</h1><p class="lead">Research first, then coaches, then our own guesses, which we call guesses.</p>
      {CLAIMS.map(g => <section key={g.group}><h2>{g.group}</h2>{g.items.map(i => <article key={i.title}><h3>{i.title}</h3><p>{i.text}{i.from.map(id => <a key={id} class="ref" href={`#s-${id}`} aria-label={`Source ${number(id)}: ${SOURCES[id].by}`} onClick={e => jump(e, id)}>{number(id)}</a>)}</p><p class="does"><b>In the app</b>{i.does}</p></article>)}</section>)}
      <section><h2>From coaches</h2><dl class="coaches">{COACHES.map(c => <div key={c.name}><dt>{c.name}</dt><dd>{c.text}</dd></div>)}</dl><p class="soft">None of them, and none of the video makers, had a hand in this app or recommend it.</p></section>
      <section><h2>Sources</h2><ol class="sources">{all.map(id => <li key={id} id={`s-${id}`} tabIndex={-1}><a href={SOURCES[id].url} target="_blank" rel="noreferrer">{SOURCES[id].title}</a> {SOURCES[id].by}, {SOURCES[id].year}</li>)}</ol></section>
      <section><h2>Please note</h2><p>One Bell gives general training advice. It does not know you, and it does not replace a doctor, a physiotherapist or a coach who can see you move. Stop when something hurts sharply.</p></section>
    </div>
  );
}
