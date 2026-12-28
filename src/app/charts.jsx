// Charts on the dark board, with inspectable marks and accessible tables.
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { dayKey, startOfDay, startOfWeek } from '../engine/days.js';
import { minutesOf } from '../engine/progress.js';

const date = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const fullDate = t => new Date(t).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
const workoutCount = n => n === 1 ? '1 workout' : `${n} workouts`;
const inspectKey = (event, index, length, select, horizontal = 1, vertical = 1) => {
  const delta = { ArrowLeft: -horizontal, ArrowRight: horizontal, ArrowUp: -vertical, ArrowDown: vertical }[event.key];
  if (delta === undefined && event.key !== 'Home' && event.key !== 'End') return;
  event.preventDefault();
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? length - 1 : Math.max(0, Math.min(length - 1, index + delta));
  select(next);
  event.currentTarget.parentNode.querySelector(`[data-mark="${next}"]`)?.focus();
};

/** Minutes per week in the selected range. */
export function WeekBars({ sessions, now = Date.now() }) {
  const [range, setRange] = useState(12), [tip, setTip] = useState(null), [expanded, setExpanded] = useState(false);
  const weeks = Array.from({ length: range }, (_, i) => { const from = startOfWeek(now, i + 1 - range), to = startOfWeek(from, 1), own = sessions.filter(s => s.ended >= from && s.ended < to && s.ended <= now); return { from, min: Math.round(own.reduce((n, s) => n + minutesOf(s), 0)), n: own.length }; });
  const max = Math.max(...weeks.map(w => w.min)), step = [10, 20, 30, 50, 100, 200].find(s => s * 3 >= max) ?? Math.ceil(max / 300) * 100, top = step * 3, W = 360, H = 170, left = 34, base = H - 22, slot = (W - left) / range, bar = Math.min(20, slot - 3), y = v => base - (v / top) * (base - 12);
  const on = tip === null ? range - 1 : Math.min(tip, range - 1), w = weeks[on];
  const labels = [...new Set([0, Math.floor((range - 1) / 3), Math.floor(2 * (range - 1) / 3), range - 1])];
  return <figure class="chart progress-chart">
    <figcaption><h2>Minutes per week</h2><p aria-live="polite"><b>{w.min} min</b> {on === range - 1 ? 'this week' : `week of ${date(w.from)}`}, {workoutCount(w.n)}</p></figcaption>
    <button type="button" class="chart-toggle" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Hide chart' : 'Show chart'}</button>
    <div class={`chart-content${expanded ? ' expanded' : ''}`}>
      <label class="chart-range">Show <select aria-label="Minutes per week date range" value={range} onChange={e => { setRange(Number(e.currentTarget.value)); setTip(null); }}><option value="12">12 weeks</option><option value="26">26 weeks</option><option value="52">52 weeks</option></select></label>
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Minutes per week. Use arrow keys to inspect weeks." onPointerLeave={e => { if (e.pointerType === 'mouse') setTip(null); }}>
        {[0, 1, 2, 3].map(i => <g key={i}><line x1={left} x2={W} y1={y(i * step)} y2={y(i * step)} class="grid-line" /><text x={left - 8} y={y(i * step) + 4} text-anchor="end">{i * step}</text></g>)}
        {weeks.map((x, i) => { const px = left + i * slot + (slot - bar) / 2, h = base - y(x.min), r = Math.min(4, h, bar / 2); return <g key={x.from} data-mark={i} role="button" tabindex={i === on ? 0 : -1} aria-label={`Week of ${date(x.from)}: ${x.min} minutes, ${workoutCount(x.n)}`} class={`chart-mark${i === on ? ' on' : ''}`} onFocus={() => setTip(i)} onKeyDown={e => inspectKey(e, i, weeks.length, setTip)} onPointerEnter={e => { if (e.pointerType === 'mouse') setTip(i); }} onPointerDown={() => setTip(i)}><rect x={left + i * slot} y="0" width={slot} height={base} fill="transparent" />{h > 0 && <path class="bar-mark" d={`M${px} ${base}V${base - h + r}q0 ${-r} ${r} ${-r}h${bar - 2 * r}q${r} 0 ${r} ${r}V${base}z`} />}</g>; })}
        {labels.map(i => <text key={i} x={left + (i + 0.5) * slot} y={H - 4} text-anchor={i === range - 1 ? 'end' : 'middle'}>{i === range - 1 ? 'Now' : new Date(weeks[i].from).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</text>)}
      </svg>
      <details><summary>As a table</summary><table><thead><tr><th scope="col">Week of</th><th scope="col">Minutes</th><th scope="col">Workouts</th></tr></thead><tbody>{weeks.slice().reverse().map(x => <tr key={x.from}><th scope="row">{date(x.from)}</th><td>{x.min}</td><td>{x.n}</td></tr>)}</tbody></table></details>
    </div>
  </figure>;
}

/** One square per local calendar day. */
export function Calendar({ sessions, now = Date.now(), weeks: initialWeeks = 18 }) {
  const scroll = useRef(null);
  const [weeks, setWeeks] = useState(initialWeeks), [tip, setTip] = useState(null), [expanded, setExpanded] = useState(false);
  const byDay = new Map(); for (const s of sessions) { if (s.ended <= now) { const key = dayKey(s.ended), entry = byDay.get(key) ?? { min: 0, n: 0 }; byDay.set(key, { min: entry.min + minutesOf(s), n: entry.n + 1 }); } }
  useLayoutEffect(() => {
    scroll.current.scrollLeft = scroll.current.scrollWidth;
  }, [weeks, expanded]);
  const first = startOfWeek(now, 1 - weeks), days = Array.from({ length: weeks * 7 }, (_, i) => startOfDay(first, i)).filter(t => t <= now), part = m => m >= 30 ? 1 : m >= 15 ? 0.72 : m > 0 ? 0.45 : 0, trained = days.filter(t => byDay.has(dayKey(t))).length;
  const on = tip === null ? days.length - 1 : Math.min(tip, days.length - 1), selected = days[on], entry = byDay.get(dayKey(selected)), min = Math.round(entry?.min ?? 0), S = 18;
  const months = days.map((d, i) => ({ d, i })).filter(({ d, i }) => i % 7 === 0 && (i === 0 || new Date(d).getMonth() !== new Date(startOfDay(d, -7)).getMonth()));
  return <figure class="chart progress-chart">
    <figcaption><h2>Days you trained</h2><p aria-live="polite"><b>{tip === null ? trained : entry ? `${min} min` : 'Rest'}</b> {tip === null ? `of the last ${days.length} days` : `on ${fullDate(selected)}`}</p></figcaption>
    <button type="button" class="chart-toggle" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Hide chart' : 'Show chart'}</button>
    <div class={`chart-content${expanded ? ' expanded' : ''}`}>
      <label class="chart-range">Show <select aria-label="Days trained date range" value={weeks} onChange={e => { setWeeks(Number(e.currentTarget.value)); setTip(null); }}><option value="12">12 weeks</option><option value="18">18 weeks</option><option value="26">26 weeks</option><option value="52">52 weeks</option></select></label>
      <div class="calendar-scroll" ref={scroll}><svg style={{ minWidth: `${weeks * S}px` }} viewBox={`0 0 ${weeks * S} ${7 * S + 18}`} role="group" aria-label="Days trained. Use arrow keys to inspect days." onPointerLeave={e => { if (e.pointerType === 'mouse') setTip(null); }}>
        {months.map(({ d, i }, index) => { const col = Math.floor(i / 7); return (index > 0 || months.length < 2 || Math.floor(months[1].i / 7) > 2) && col < weeks - 1 ? <text key={d} x={col * S} y="11">{new Date(startOfDay(d, 6)).toLocaleDateString('en-US', { month: 'short' })}</text> : null; })}
        {days.map((d, i) => { const x = byDay.get(dayKey(d)), m = x?.min ?? 0; return <g key={d} data-mark={i} role="button" tabindex={i === on ? 0 : -1} aria-label={`${fullDate(d)}: ${x ? `${Math.round(m)} minutes, ${workoutCount(x.n)}` : 'rest'}`} class={`chart-mark${i === on ? ' selected' : ''}`} onFocus={() => setTip(i)} onKeyDown={e => inspectKey(e, i, days.length, setTip, 7, 1)} onPointerEnter={e => { if (e.pointerType === 'mouse') setTip(i); }} onPointerDown={() => setTip(i)}><rect x={Math.floor(i / 7) * S} y={(i % 7) * S + 18} width={S} height={S} fill="transparent" /><rect x={Math.floor(i / 7) * S + 1} y={(i % 7) * S + 19} width={S - 2} height={S - 2} rx="4" class={x ? 'day on' : 'day'} style={x ? { fillOpacity: part(m) || 0.45 } : undefined} /></g>; })}
      </svg></div>
      <p class="key"><span><i class="k0" />Rest</span><span><i class="k1" />Under 15 min</span><span><i class="k2" />15 to 30</span><span><i class="k3" />30 and more</span></p>
      <details><summary>As a table</summary><table><thead><tr><th scope="col">Day</th><th scope="col">Minutes</th><th scope="col">Workouts</th></tr></thead><tbody>{days.slice().reverse().map(d => { const x = byDay.get(dayKey(d)); return <tr key={d}><th scope="row">{date(d)}</th><td>{Math.round(x?.min ?? 0)}</td><td>{x?.n ?? 0}</td></tr>; })}</tbody></table></details>
    </div>
  </figure>;
}
/** Tries of one challenge over time. */
export function Tries({ tries, unit }) {
  if (tries.length < 2) return null;
  const last = tries.slice(-10), W = 160, H = 46, hi = Math.max(...last.map(t => t.score)), lo = Math.min(...last.map(t => t.score)), x = i => 6 + (i / (last.length - 1)) * (W - 12), y = v => (hi === lo ? H / 2 : H - 7 - ((v - lo) / (hi - lo)) * (H - 14));
  return <svg class="spark" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${last.length} tries: ${last.map(t => t.score).join(', ')} ${unit}`}><polyline points={last.map((t, i) => `${x(i)},${y(t.score)}`).join(' ')} />{last.map((t, i) => (i === last.length - 1 ? <circle key={i} cx={x(i)} cy={y(t.score)} r="4.5" /> : null))}</svg>;
}
