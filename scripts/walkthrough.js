// Uses the built app like a person would: first visit, a whole workout, and every screen checked for accessibility.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/app.js';
import { MOVES } from '../src/data/moves.js';
import { build } from '../src/engine/generator.js';
import { start } from '../src/engine/player.js';
import { duration } from '../src/figure/solve.js';
import { openStore } from '../server/store.js';
import { launch, sleep } from './browser.js';
import { AS_ROBIN, ID, history, people } from './sample.js';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8'), dir = mkdtempSync(join(tmpdir(), 'bell-db-')), shots = process.env.SHOTS ?? 'shots';
const serve = async name => {
  const store = openStore(join(dir, `${name}.db`)), server = createApp({ store, dist: 'dist', version: { version: '0.0.0', commit: 'test' } }).listen(0, '127.0.0.1');
  await new Promise(ok => server.once('listening', ok));
  return { store, url: `http://127.0.0.1:${server.address().port}/`, close: () => { server.closeAllConnections(); server.close(); store.close(); } };
};
// The limits on waiting below only say when to give up. They are long because the runner is sometimes ten times slower than usual (#13).
const must = (ok, what) => { if (!ok) throw new Error(what); };
/** The clock of the page runs faster, so a workout takes seconds. `hold(true)` stops it, for a look at something that a slow computer would otherwise be too late for. */
const FAST = n => `{ const real = performance.now.bind(performance); let off = 0, held = null; performance.now = () => held ?? real() * ${n} - off; window.hold = on => { if (on) held ??= performance.now(); else if (held !== null) { off = real() * ${n} - held; held = null; } }; }`;
const check = async (p, name) => {
  await p.js(`${axe}; window.axe = axe`);
  // Text that is still fading in has too little contrast, so everything that moves goes to its end first.
  const bad = await p.js('for (const a of document.getAnimations()) if (a.effect.getComputedTiming().endTime !== Infinity) a.finish(); const r = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"], rules: { region: { enabled: false } } }); return r.violations.map(v => `${v.id}: ${v.nodes.length}x ${v.nodes[0].html.slice(0, 140)} ${v.nodes[0].any[0]?.message ?? ""}`)');
  must(!bad.length, `${name} is not accessible:\n${bad.join('\n')}`);
  const wide = await p.js('return document.documentElement.scrollWidth - innerWidth'); must(wide <= 0, `${name} is ${wide}px too wide`);
  must(!p.errors.length, `${name} has errors:\n${p.errors.join('\n')}`);
};

/**
 * Films the figure on the page, and shows the film when the app asks for a camera: one round every three seconds.
 * The figure gets a clock of its own while it is filmed. On a slow computer it moves slower, and the film would end halfway down.
 * The film never runs more than a quarter of a second ahead of the coach, so a slow computer sees slower squats and not fewer pictures of each.
 * The clock of the coach runs with the film, and so does the clock of a set on time: by the clock on the wall a slow computer would show squats of ten seconds, and only one of them before the time is up.
 * Between two sets the figure stands and waits, like people do. A set that begins halfway up a squat has a repetition that nobody can judge.
 * `window.shown` is the number of squats shown during a set on time. With `window.shallow` they turn around less than half way down.
 */
const FILM = `{ const film = [], frame = requestAnimationFrame.bind(window), get = HTMLCanvasElement.prototype.getContext, wall = performance.now.bind(performance), Video = HTMLVideoElement.prototype, look = Video.requestVideoFrameCallback;
  let filmed = null, looking = false, behind = 0, told = 0; performance.now = () => (looking && filmed ? filmed() : told = Math.max(told, wall() - behind)); Video.requestVideoFrameCallback = function (f) { return look.call(this, (...a) => { looking = true; try { f(...a); } finally { looking = false; } }); };
  HTMLCanvasElement.prototype.getContext = function (kind, o) { return get.call(this, kind, /webgl/.test(kind) ? { ...o, preserveDrawingBuffer: true } : o); };
  let clock = null, ahead = 0; window.requestAnimationFrame = f => frame(t => f(clock ?? t + ahead));
  window.record = async secs => { const c = document.querySelector('.demo .view canvas'), from = performance.now() + ahead; for (let i = 1; i <= secs / 0.09; i++) { clock = from + i * 90; await new Promise(ok => frame(ok)); film.push(await createImageBitmap(c)); } ahead = Math.max(0, clock - performance.now()); clock = null; return film.length; };
  navigator.mediaDevices.getUserMedia = async () => { const c = document.createElement('canvas'), g = c.getContext('2d'); const from = wall(); let at = 0, turn = 0, may = 250, last = from; c.width = 640; c.height = 480; window.looked = () => { may = 250; }; filmed = () => from + at;
    const show = () => { const now = wall(), step = Math.min(now - last, may); if (document.querySelector('.play[data-phase=work] .number')?.innerText.match(/second|left/)) { shown += step / 3000; behind += now - last - step; } last = now; may -= step; at += step; turn = document.querySelector('.play:not([data-phase=work])') ? 0 : turn + step;
      const part = turn / 3000 % 1, b = film[Math.floor((window.shallow && part > 0.32 && part < 0.83 ? 0.32 : part) * film.length)], k = Math.min(600 / b.width, 460 / b.height); g.fillStyle = '#b9b4aa'; g.fillRect(0, 0, 640, 480); g.drawImage(b, 320 - b.width * k / 2, 240 - b.height * k / 2, b.width * k, b.height * k); };
    show(); const out = window.stream = c.captureStream(30), run = setInterval(() => (out.getTracks()[0].readyState === 'ended' ? clearInterval(run) : show()), 33); return out; };
  window.shown = 0; const W = Worker; window.Worker = class extends W { constructor(...a) { super(...a); this.addEventListener('message', e => { if (e.data.ms || e.data.error) window.looked(); }); } }; }`;

const plays = {
  /** Today’s recovery and week, plus the progress charts and their desktop controls. */
  async dashboard(browser) {
    const s = await serve('dashboard'); fillStore(s.store);
    try {
      const desktop = await browser.page({ url: s.url, width: 1280, height: 800, before: AS_ROBIN });
      try {
        await desktop.until("document.querySelector('.today .poster-text h1') && document.querySelector('.recovery') && document.querySelector('.week')");
        await sleep(350); await desktop.shot(`${shots}/walk-dashboard-desktop.png`); await check(desktop, 'dashboard desktop');
        const today = await desktop.js("return { recovery: document.querySelector('.recovery').innerText, week: document.querySelector('.week').innerText, days: document.querySelectorAll('.week li').length }");
        must(/recover|muscle/i.test(today.recovery), `Today recovery is missing: ${today.recovery}`);
        must(today.days === 7 && /week|day|goal/i.test(today.week), `Today week is missing: ${today.week}`);
      } finally { await desktop.close(); }

      const mobile = await browser.page({ url: s.url, before: AS_ROBIN });
      try {
        await mobile.until("document.querySelector('.poster-text') && document.querySelectorAll('.poster-text h1').length");
        const count = await mobile.js("return document.querySelectorAll('.hand .card').length + 1");
        must(count > 1, `There are not enough workout options to swipe (${count})`);
        const before = await mobile.js("return document.querySelector('.poster-text h1').textContent");
        const box = await mobile.js("const r = document.querySelector('.poster-text').getBoundingClientRect(); return { x: r.x + r.width * .75, y: r.y + r.height / 2 }");
        await mobile.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x, y: box.y, id: 1 }] });
        await mobile.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x - 140, y: box.y, id: 1 }] });
        await mobile.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await mobile.until(`document.querySelector('.poster-text h1')?.textContent !== ${JSON.stringify(before)}`);
        await mobile.shot(`${shots}/walk-dashboard-mobile.png`); await check(mobile, 'dashboard mobile');
      } finally { await mobile.close(); }

      const charts = await browser.page({ url: `${s.url}#/progress`, width: 390, height: 844, before: AS_ROBIN });
      try {
        await charts.until("document.querySelectorAll('.progress-chart').length === 2");
        must(await charts.js("return [...document.querySelectorAll('.chart-content')].every(e => !e.classList.contains('expanded'))"), 'Mobile charts are not compact initially');
        for (const i of [0, 1]) {
          await charts.tap('.chart-toggle', 'Show chart');
          await charts.until(`document.querySelectorAll('.chart-content')[${i}].classList.contains('expanded')`);
        }
        await charts.js("const select = document.querySelector('.chart-range select[aria-label^=Days]'); select.value = '52'; select.dispatchEvent(new Event('change', { bubbles: true }))");
        await charts.until("(() => { const e = document.querySelector('.calendar-scroll'); return e.scrollLeft > 0 && e.scrollWidth - e.clientWidth - e.scrollLeft < 2; })()");
        await charts.shot(`${shots}/walk-dashboard-mobile-charts.png`); await check(charts, 'expanded mobile charts');
      } finally { await charts.close(); }

      const wide = await browser.page({ url: `${s.url}#/progress`, width: 1280, height: 800, before: AS_ROBIN });
      try {
        await wide.until("document.querySelectorAll('.progress-chart').length === 2");
        await wide.tap('.progress-chart .chart-range select', '12 weeks');
        await wide.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowDown', code: 'ArrowDown' });
        await wide.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowDown', code: 'ArrowDown' });
        await wide.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter' });
        await wide.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter' });
        await wide.until("document.querySelector('.progress-chart svg').querySelectorAll('[data-mark]').length === 26");
        await wide.js("const m = document.querySelector('.progress-chart svg [data-mark=\"8\"]'); m.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, pointerType: 'mouse' }))");
        await wide.until("document.querySelector('.progress-chart figcaption p').textContent.includes('week of')");
        const mark = await wide.js("return document.querySelector('.progress-chart svg [data-mark=\"8\"]').getAttribute('aria-label')");
        must(/Week of .* minutes, .* workout/.test(mark), `Week mark is not accessible: ${mark}`);
        await wide.js("const m = document.querySelector('.progress-chart svg [data-mark=\"8\"]'); m.focus(); m.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))");
        await wide.until("document.activeElement?.getAttribute('data-mark') === '9'");
        must(await wide.js("return document.querySelector('.progress-chart svg').getAttribute('aria-label').includes('arrow keys')"), 'Week chart has no keyboard instructions');
        await wide.shot(`${shots}/walk-dashboard-desktop-charts.png`); await check(wide, 'desktop charts');
      } finally { await wide.close(); }
    } finally { s.close(); }
  },
  /** Paused quick settings, focus mode, and the wide workout timeline. */
  async controls(browser) {
    const s = await serve('controls'); fillStore(s.store);
    const w = build(s.store.profile(ID), [], { format: 'pairs', minutes: 8, seed: 'walk-controls' });
    const saved = { ...start(w), workout: w };
    try {
      for (const [name, options] of [['mobile', {}], ['desktop', { width: 1280, height: 800 }]]) {
        const p = await browser.page({ url: `${s.url}#/play`, ...options, before: `${AS_ROBIN} localStorage.setItem('onebell.play', ${JSON.stringify(JSON.stringify(saved))}); localStorage.setItem('onebell.workout', ${JSON.stringify(JSON.stringify(w))});` });
        try {
          await p.until("document.querySelector('.play[data-paused=true]')");
          await p.tap('.quick-toggle'); await p.until("document.querySelector('.quick')");
          must(await p.js("return document.querySelector('.play').dataset.paused === 'true'"), 'Quick settings unpaused the workout');
          const beeps = "[...document.querySelectorAll('.quick .switch')].find(e => e.textContent.trim().startsWith('Beeps'))";
          const initial = await p.js(`return ${beeps}.querySelector('input').checked`);
          await p.js(`${beeps}.click()`); await p.until(`JSON.parse(localStorage.getItem('onebell.device')).beeps === ${!initial}`);
          await p.js(`${beeps}.click()`); await p.until(`JSON.parse(localStorage.getItem('onebell.device')).beeps === ${initial}`);
          await p.tap('.quick .btn', 'Done'); await p.until("!document.querySelector('.quick') && document.querySelector('.play[data-paused=true]')");
          if (name === 'desktop') {
            await p.until("document.querySelector('.timeline') && getComputedStyle(document.querySelector('.timeline')).display !== 'none'");
            must(await p.js("return document.querySelectorAll('.timeline li').length >= 2 && document.querySelector('.timeline')?.getAttribute('aria-label') === 'Workout timeline'"), 'Desktop timeline is missing its steps or label');
          }
          await p.tap('.focus-toggle'); await p.until("document.querySelector('.play[data-focus=true]') && document.querySelector('.focus-toggle').getAttribute('aria-label') === 'Exit focus mode'");
          await p.tap('.focus-toggle'); await p.until("document.querySelector('.play[data-focus=false]') && document.querySelector('.focus-toggle').getAttribute('aria-label') === 'Enter focus mode'");
          await p.tap('.play footer .btn'); await p.until("document.querySelector('.play[data-paused=false]')");
          await p.tap('.quick-toggle'); await p.until("document.querySelector('.play[data-paused=true] .quick')");
          await p.tap('.quick .btn', 'Done'); await p.until("document.querySelector('.play[data-paused=false]') && !document.querySelector('.quick')");
          await p.shot(`${shots}/walk-controls-${name}.png`); await check(p, `${name} controls`);
        } finally { await p.close(); }
      }
    } finally { s.close(); }
  },
  /** From the very first visit to the saved workout. */
  async first(browser) {
    const s = await serve('first'), p = await browser.page({ url: s.url, before: FAST(16) });
    try {
      await p.until("document.querySelector('.welcome input')"); await check(p, 'welcome'); await p.shot(`${shots}/walk-1-welcome.png`);
      await p.js("document.querySelector('.welcome input').focus()"); await p.send('Input.insertText', { text: 'Alex' });
      await p.tap('.btn', 'Next'); await p.until("document.querySelector('.weights')");
      const offered = await p.js("return [...document.querySelectorAll('.weights button')].map(b => b.textContent).join()"); must(offered === '10 lb,15 lb,20 lb,25 lb,30 lb,35 lb,40 lb,45 lb,50 lb', `Wrong bells on offer: ${offered}`);
      await p.tap('.weights button', '25 lb'); await p.tap('.weights button', '35 lb'); await sleep(700); await p.shot(`${shots}/walk-2-bell.png`); await check(p, 'bells');
      await p.tap('.btn', 'Next'); await p.tap('.chip', 'Some practice'); await p.tap('.btn', 'Next'); await p.tap('.chip', 'Stronger'); await check(p, 'goal');
      await p.tap('.btn', 'Next'); await p.tap('.chip', '8 min'); await p.tap('.btn', 'Next'); await p.tap('.chip', 'Knees'); await check(p, 'care'); await p.tap('.btn', 'Deal my first workout');
      await p.until("document.querySelector('.poster-card h1')"); await p.shot(`${shots}/walk-3-today.png`);
      const title = await p.js("return document.querySelector('.poster-card h1').textContent"); await p.tap('.btn', 'Deal again'); await p.until(`document.querySelector('.poster-card h1').textContent !== ${JSON.stringify(title)}`);
      await p.tap('.btn', 'Let’s go'); await p.until("document.querySelector('.block.main')"); await sleep(800); await check(p, 'preview');
      const before = await p.js("return document.querySelector('.block.main').innerText"); await p.tap('.block.main .round'); await p.until(`document.querySelector('.block.main').innerText !== ${JSON.stringify(before)}`); await p.shot(`${shots}/walk-4-preview.png`);
      await p.tap('.sticky .btn', 'Start'); await p.until("document.querySelector('.play')"); await sleep(300); await check(p, 'player');
      // Stop, take a break, come back: the workout waits.
      await p.tap('.play header .end'); await p.until("document.querySelector('.sheet[open]')"); await check(p, 'ways out'); await p.tap('.sheet .btn', 'Take a break'); await p.tap('.resume'); await p.until("document.querySelector('.play')"); await p.tap('.play footer .btn', 'Go on');
      const seen = new Set();
      for (const end = Date.now() + 300000; !(await p.js("return !!document.querySelector('.feels')"));) {
        must(Date.now() < end, 'The workout did not end'); must(!p.errors.length, p.errors.join('\n'));
        const phase = await p.js("const b = document.querySelector('.play')?.dataset.phase, d = [...document.querySelectorAll('.play footer .btn')].find(e => e.textContent === 'Done'); return d ? 'reps' : b");
        if (phase && !seen.has(phase)) { seen.add(phase); await p.shot(`${shots}/walk-5-${phase}.png`); await check(p, `player ${phase}`); }
        if (await p.js("return document.querySelector('.play')?.dataset.paused === 'true'")) await p.js("document.querySelectorAll('.play footer button')[1].click()"); // a slow computer can look like a sleeping phone
        else if (phase === 'reps') await p.js("[...document.querySelectorAll('.play footer .btn')].find(e => e.textContent === 'Done')?.click()");
        await sleep(120);
      }
      must(seen.has('section') && seen.has('soft') && (seen.has('reps') || seen.has('work')), `Only saw ${[...seen]}`); // which formats come up depends on the day
      await check(p, 'finish'); await p.shot(`${shots}/walk-6-finish.png`); await p.tap('.feels button', 'Just right'); await p.until("document.querySelector('.result')"); await sleep(1500); await p.shot(`${shots}/walk-7-result.png`); await check(p, 'result');
      const [profile] = s.store.profiles(), saved = s.store.sessions(profile.id); must(saved.length === 1 && saved[0].feel === 'good' && saved[0].items.length >= 2 && saved[0].warmed && saved[0].stretched, `Saved wrongly: ${JSON.stringify(saved)}`);
      must(profile.avoid[0] === 'knee' && profile.bell === 11.34 && profile.unit === 'lb', `Profile saved wrongly: ${JSON.stringify(profile)}`);
      await p.tap('.sticky .btn', 'Good'); await p.until("document.querySelectorAll('.week li.done').length === 1"); await check(p, 'today');
      // Without a connection: changes wait and are sent later.
      const net = offline => p.send('Network.emulateNetworkConditions', { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      await p.js("location.hash = '#/moves/deadlift'"); await p.until("document.querySelector('.move-page .btn.quiet')"); await sleep(400); await net(true); await p.tap('.move-page .btn', 'Show me more often'); await p.until("document.querySelector('.offline')");
      must(!s.store.profile(profile.id).liked.length, 'Saved without a connection?'); await net(false); await p.js("dispatchEvent(new Event('online'))"); await p.until("!document.querySelector('.offline')"); must(s.store.profile(profile.id).liked[0] === 'deadlift', 'The change was lost');
    } finally { await p.shot(`${shots}/walk-last.png`).catch(() => {}); await p.close(); s.close(); }
  },
  async light(browser) { await everything(browser, 'light', {}); },
  async dark(browser) { await everything(browser, 'dark', { dark: true }); },
  async wide(browser) { await everything(browser, 'wide', { width: 1280, height: 800 }); },
  /** Intervals, picked up where they were left: work and rest on a phone in the dark and on a wide screen. */
  async intervals(browser) {
    const s = await serve('intervals'); fillStore(s.store); const w = build(s.store.profile(ID), [], { format: 'intervals', minutes: 8, seed: 'walk' });
    try {
      await Promise.all(Object.entries({ dark: { dark: true }, wide: { width: 1280, height: 800 } }).map(async ([name, options]) => {
        const p = await browser.page({ url: s.url, ...options, before: `${FAST(6)} ${AS_ROBIN} localStorage.setItem('onebell.play', ${JSON.stringify(JSON.stringify({ ...start(w), workout: w }))})` });
        await p.tap('.resume'); await p.until("document.querySelector('.play')");
        const seen = new Set();
        for (const end = Date.now() + 240000; !(seen.has('work') && seen.has('rest') && seen.has('section'));) {
          must(Date.now() < end, `${name}: only saw ${[...seen]}`);
          const phase = await p.js(`const d = document.querySelector('.play'), b = [...document.querySelectorAll('.play footer button')]; if (d.dataset.paused === 'true') { b[1].click(); return ''; } if (d.dataset.phase === 'soft') b[2].click(); else if (!${JSON.stringify([...seen])}.includes(d.dataset.phase)) hold(true); return d.dataset.phase`);
          if (phase && phase !== 'soft' && !seen.has(phase)) { seen.add(phase); await sleep(100); await p.shot(`${shots}/walk-intervals-${name}-${phase}.png`); await check(p, `${name} ${phase}`); if (phase === 'section') {
            // The banner bounces while it lands, so it gets to its place before it is measured.
            const covers = "for (const a of document.getAnimations()) if (a.effect.getComputedTiming().endTime !== Infinity) a.finish(); const a = document.querySelector('.banner').getBoundingClientRect(), b = document.querySelector('.stage .view').getBoundingClientRect(); return a.bottom > b.top + 1 && a.right > b.left && a.left < b.right"; must(!(await p.js(covers)), `${name}: the banner lies on the figure`);
            if (name === 'dark') { const size = (width, height) => p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true }); await size(854, 364); await sleep(250); must(!(await p.js(covers)), 'On its side: the banner lies on the figure'); await p.shot(`${shots}/walk-intervals-side-section.png`); await size(390, 844); }
          } await p.js('hold(false)'); }
          await sleep(80);
        }
        await p.close();
      }));
    } finally { s.close(); }
  },
  /** Out of time after one set: longer rests from here on, then straight to the stretches, then the end. All of it is saved. */
  async early(browser) {
    const s = await serve('early'); fillStore(s.store); const w = build(s.store.profile(ID), [], { format: 'pairs', minutes: 20, seed: 'walk' }), before = s.store.sessions(ID).length;
    const p = await browser.page({ url: `${s.url}#/play`, before: `${AS_ROBIN} if (!localStorage.getItem('onebell.workout')) localStorage.setItem('onebell.workout', ${JSON.stringify(JSON.stringify(w))})` });
    const phase = "document.querySelector('.play')?.dataset.phase", skipTo = async what => { for (const end = Date.now() + 20000; (await p.js(`return ${phase}`)) !== what;) { must(Date.now() < end, `No ${what}`); await p.js("document.querySelector('.play footer [aria-label=Skip]')?.click()"); await sleep(60); } };
    try {
      await p.until("document.querySelector('.play')"); await skipTo('work'); await p.tap('.play footer .btn', 'Done');
      // Between the two exercises there may be a change of position first, which has no rest to set.
      for (const end = Date.now() + 20000; !(await p.js(`return ${phase} === 'rest' && !!document.querySelector('.longer')`));) { must(Date.now() < end, 'No rest to set'); await p.js("document.querySelector('.play footer [aria-label=Skip]')?.click()"); await sleep(60); }
      await p.tap('.longer'); await p.until("document.querySelector('.sheet .rests')"); await p.js("const e = document.querySelector('.sheet .rests select'); e.value = '90'; e.dispatchEvent(new Event('change', { bubbles: true }))"); await sleep(300); await p.shot(`${shots}/walk-early-rests.png`); await check(p, 'rests in the player'); await p.tap('.sheet [aria-label=Close]');
      await p.until("document.querySelector('.play')?.dataset.paused === 'false' && Number(document.querySelector('.number b').textContent) > 60"); await p.shot(`${shots}/walk-early-rest.png`);
      await p.tap('.play header .end'); await p.until("/1 exercise/.test(document.querySelector('.sheet p')?.textContent)"); await sleep(300); await p.shot(`${shots}/walk-early-end.png`); await check(p, 'end in the middle');
      await p.tap('.sheet .btn', 'Skip to stretching'); await p.until("document.querySelector('.play')?.dataset.phase === 'section' && /Exercises done/.test(document.querySelector('.banner')?.textContent)"); await sleep(400); await p.shot(`${shots}/walk-early-stretch.png`); await check(p, 'between exercises and stretches');
      await p.tap('.play header .end'); await p.tap('.sheet .btn', 'End and save'); await p.tap('.feels button', 'Just right'); await p.until("document.querySelector('.result')");
      for (const end = Date.now() + 5000; s.store.sessions(ID).length === before && Date.now() < end;) await sleep(50);
      const saved = s.store.sessions(ID); must(saved.length === before + 1 && saved.some(x => x.items.length === 1 && x.items[0].sets > 0 && !x.stretched && x.title === w.title), 'The short workout was not saved'); must(!p.errors.length, p.errors.join('\n'));
    } finally { await p.shot(`${shots}/walk-early-last.png`).catch(() => {}); await p.close(); s.close(); }
  },
  /** The usual rest from the settings, another one for a single workout, and the player keeps to it. */
  async rest(browser) {
    const s = await serve('rest'); fillStore(s.store); const w = build(s.store.profile(ID), [], { format: 'pairs', minutes: 20, seed: 'walk' });
    const pick = (name, value) => `const l = [...document.querySelectorAll('.rests label')].find(l => l.textContent.startsWith(${JSON.stringify(name)})), e = l.querySelector('select'); e.value = ${JSON.stringify(value)}; e.dispatchEvent(new Event('change', { bubbles: true }));`;
    const shown = "return Object.fromEntries([...document.querySelectorAll('.rests label')].map(l => [l.querySelector('b').textContent, l.querySelector('select').selectedOptions[0].textContent]))";
    try {
      await Promise.all(Object.entries({ phone: {}, dark: { dark: true }, wide: { width: 1280, height: 800 } }).map(async ([name, options]) => {
        const p = await browser.page({ url: `${s.url}#/workout`, ...options, before: `${AS_ROBIN} if (!localStorage.getItem('onebell.workout')) localStorage.setItem('onebell.workout', ${JSON.stringify(JSON.stringify(w))})` });
        await p.until("document.querySelector('.rests')"); await sleep(500); const auto = await p.js(shown); must(auto['Between exercises'] === 'Auto (15 s)' && auto['Between rounds'] === 'Auto (50 s)' && !('Between sets' in auto), `Wrong rests: ${JSON.stringify(auto)}`);
        await p.js(pick('Between rounds', '90')); await p.until("document.querySelector('.rests label:last-child select').value === '90'"); await p.js("document.querySelector('.rests').scrollIntoView({ block: 'center' })"); await sleep(200); await p.shot(`${shots}/walk-rest-${name}-preview.png`); await check(p, `${name} rests`);
        const kept = await p.js("return JSON.parse(localStorage.getItem('onebell.workout')).blocks.flatMap(b => b.steps).filter(s => s.do === 'rest').map(s => s.seconds)"); must(kept.includes(90) && kept.includes(15) && !kept.includes(50), `Wrong rests in the workout: ${kept}`);
        if (name === 'phone') {
          await p.tap('.sticky .btn', 'Start'); await p.until("document.querySelector('.play')");
          for (const end = Date.now() + 120000; !(await p.js("return document.querySelector('.play')?.dataset.phase === 'rest' && Number(document.querySelector('.number b').textContent) > 60"));) { must(Date.now() < end, 'The long rest never came'); await p.js("document.querySelector('.play footer [aria-label=Skip]')?.click(); if (document.querySelector('.play')?.dataset.phase === 'rest' && Number(document.querySelector('.number b').textContent) < 60) document.querySelectorAll('.play footer button')[1].click()"); await sleep(60); }
          await p.shot(`${shots}/walk-rest-player.png`); must(!s.store.profile(ID).rest, 'One workout changed the settings');
        }
        await p.js("location.hash = '#/settings'"); await p.until("document.querySelector('.settings .rests')"); await sleep(400); if (name === 'phone') { await p.js(pick('Between exercises', '30')); await p.js(pick('Between sets', '0')); }
        await p.js("document.querySelector('.rests').scrollIntoView({ block: 'center' })"); await sleep(400); await p.shot(`${shots}/walk-rest-${name}-settings.png`); await check(p, `${name} usual rests`); await p.close();
      }));
      const { rest } = s.store.profile(ID); must(rest?.exercise === 30 && rest.set === 0 && rest.round === undefined, `Saved wrongly: ${JSON.stringify(rest)}`);
    } finally { s.close(); }
  },
  /** The recorded voice: chosen in the settings, heard in a workout, and still there without a connection. The voice of the browser stays silent. */
  async voice(browser) {
    const s = await serve('voice'); fillStore(s.store); const w = build(s.store.profile(ID), [], { format: 'pairs', minutes: 8, seed: 'walk' });
    const spy = `window.heard = []; window.improvised = []; { const start = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { heard.push({ secs: this.buffer.duration, loud: Math.max(...this.buffer.getChannelData(0).filter((_, i) => i % 50 === 0)), state: this.context.state }); return start.apply(this, a); }; if ('speechSynthesis' in window) speechSynthesis.speak = u => improvised.push(u.text); }`;
    const p = await browser.page({ url: `${s.url}#/settings`, before: `${spy} ${AS_ROBIN} if (!localStorage.getItem('onebell.workout')) localStorage.setItem('onebell.workout', ${JSON.stringify(JSON.stringify(w))})` });
    const heard = (n, secs) => p.until(`heard.length >= ${n} && heard.every(h => h.secs > 0.2 && h.loud > 0.05 && h.state === 'running')`, secs), loaded = "performance.getEntriesByType('resource').filter(r => r.name.endsWith('.bin')).map(r => r.name.split('/').at(-1).replace(/-.{8}\\.bin$/, '')).join()";
    try {
      await p.until(`${loaded} === 'heart'`); await p.tap('.settings .btn', 'Hear it'); await heard(3); const normal = await p.js('return heard[0].secs');
      await p.until(`document.querySelector('[aria-label="Voice detail"] [aria-pressed="true"]')?.textContent === 'Standard'`);
      for (const name of ['Minimal', 'Detailed']) {
        await p.js('heard.length = 0');
        await p.tap('[aria-label="Voice detail"] .chip', name);
        const clips = name === 'Minimal' ? 2 : 4;
        await heard(clips); must(await p.js('return heard.length') === clips, 'Unexpected coaching preview');
        await p.until(`JSON.parse(localStorage.getItem('onebell.device')).voiceDetail === '${name.toLowerCase()}'`);
      }
      await p.js('heard.length = 0'); must(!(await p.js("return /Slower/.test(document.querySelector('#part-voice').textContent)")), 'The slow voice is back'); await p.tap('.chip', 'Michael'); await p.until(`${loaded} === 'heart,michael'`); await heard(4);
      await p.js("document.querySelector('[aria-label=\"Who speaks\"]').scrollIntoView({ block: 'center' })"); await sleep(300); await p.shot(`${shots}/walk-voice-settings.png`); await check(p, 'voice settings');
      must(await p.js("const d = JSON.parse(localStorage.getItem('onebell.device')); return d.speaker === 'michael'"), 'The choice was not kept');
      await p.js("location.hash = '#/workout'"); await p.until("document.querySelector('.block.main')"); await p.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await p.js('heard.length = 0');
      await p.tap('.sticky .btn', 'Start'); await heard(3, 60); // "Get ready", the movement and, once the countdown is over, its repetitions or cue. A busy computer needs a while to get there.
      must(!(await p.js('return improvised.length')), `The browser spoke: ${await p.js('return improvised.join()')}`); must(!p.errors.length, p.errors.join('\n'));
    } finally { await p.close(); s.close(); }
  },
  /** Box breathing is led by the voice: a word for each phase, the seconds after it, one a second, and the screen says the same. */
  async breath(browser) {
    const s = await serve('breath'); fillStore(s.store); const made = build(s.store.profile(ID), [], { format: 'pairs', minutes: 8, seed: 'walk' });
    const w = { ...made, blocks: [{ kind: 'stretch', name: 'Stretch', steps: [{ do: 'work', move: 'box-breathing', side: null, seconds: 48, soft: true }] }] };
    const spy = "window.heard = []; { const start = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { heard.push({ at: performance.now(), secs: this.buffer.duration }); return start.apply(this, a); }; }";
    const p = await browser.page({ url: s.url, before: `${spy} ${AS_ROBIN} localStorage.setItem('onebell.play', ${JSON.stringify(JSON.stringify({ ...start(w), workout: w }))})` });
    try {
      await p.tap('.resume'); await p.until("document.querySelector('.play')"); if (await p.js("return document.querySelector('.play').dataset.paused === 'true'")) await p.tap('.play footer .btn');
      await p.until("document.querySelector('.phase')?.textContent && /^In/.test(document.querySelector('.number').textContent)", 30); const from = await p.js('return performance.now()');
      // The page writes down itself what it shows. Checking for accessibility keeps it busy, so that waits until the first round is over.
      await p.js("window.seen = []; setInterval(() => { const now = document.querySelector('.number')?.textContent; if (now && seen.at(-1) !== now) seen.push(now); }, 40)"); await p.until("seen.length > 16", 30); const seen = await p.js('return seen');
      const played = await p.js('return heard'); await p.until("/^Hold/.test(document.querySelector('.number').textContent)", 10); await p.shot(`${shots}/walk-breath-hold.png`); await check(p, 'breathing');
      must(seen.slice(0, 16).join(' ') === ['In', 'Hold', 'Out', 'Hold'].flatMap(x => [1, 2, 3, 4].map(n => `${x}${n}`)).join(' '), `Wrong on the screen: ${seen}`);
      const heard = played.filter(h => h.at > from - 500).slice(0, 16), gaps = heard.slice(1).map((h, i) => h.at - heard[i].at), secs = heard.map(h => h.secs);
      must(heard.length === 16 && gaps.every(g => g > 600 && g < 1400), `Not one a second: ${gaps.map(Math.round)}`); must(heard.every((h, i) => !gaps[i] || h.secs * 1000 < 1000), `Too long for a second: ${secs}`);
      must([1, 2, 3].every(n => secs[n] === secs[n + 4] && secs[n] === secs[n + 8] && secs[n] === secs[n + 12]) && secs[4] === secs[12], `Wrong words: ${secs}`); must(!p.errors.length, p.errors.join('\n'));
    } finally { await p.shot(`${shots}/walk-breath-last.png`).catch(() => {}); await p.close(); s.close(); }
  },
  /** Several people on one device: changing who trains, a paused workout that waits for its owner, somebody new, and a device that asks at the start. */
  async people(browser) {
    const s = await serve('people'); fillStore(s.store); const w = build(s.store.profile(ID), [], { format: 'pairs', minutes: 20, seed: 'walk' }), KIM = people()[1][0];
    const p = await browser.page({ url: s.url, before: `if (!localStorage.getItem('onebell.me')) { localStorage.setItem('onebell.me', JSON.stringify('${ID}')); localStorage.setItem('onebell.play', ${JSON.stringify(JSON.stringify({ ...start(w), workout: w }))}); }` });
    const badge = name => p.until(`document.querySelector('.me b')?.textContent === '${name}'`), net = offline => p.send('Network.emulateNetworkConditions', { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    try {
      // With more than one person the app asks when it starts. Looking at the list changes nothing.
      const last = name => p.until(`document.querySelector('.people [aria-current]')?.textContent.includes('${name}')`), again = () => p.js('window.old = true; location.reload()').catch(() => {}).then(() => p.until('!window.old && document.querySelector("h1")'));
      await last('Robin'); await p.tap('.people button', 'Robin'); await badge('Robin'); await p.until("document.querySelector('.resume')"); await p.tap('.me'); await p.until("document.querySelector('.people [aria-current]')?.textContent.includes('Robin')"); await sleep(300); await p.shot(`${shots}/walk-people-who.png`); await check(p, 'who'); await p.tap('.back'); await badge('Robin');
      // Without a connection there is nothing to show for somebody who never trained on this device.
      await p.tap('.me'); await net(true); await p.tap('.people button', 'Kim'); await p.until("/No connection/.test(document.querySelector('.toast')?.textContent)"); await net(false); await p.tap('.back'); await badge('Robin'); must(await p.js("return !!document.querySelector('.resume')"), 'The paused workout is gone after a failed change');
      await p.tap('.tabs a', 'Settings'); await p.until("document.querySelector('.settings') && document.querySelector('.tabs a[aria-current]')?.textContent === 'Settings'"); await p.tap('.settings .btn', 'Switch user'); await p.tap('.people button', 'Kim'); await badge('Kim'); must(await p.js("return !document.querySelector('.resume')"), 'Kim got the workout of Robin');
      // Whoever has been here before can also be chosen without a connection.
      await p.tap('.me'); await net(true); await p.tap('.people button', 'Robin'); await badge('Robin'); await p.until("document.querySelector('.resume')?.textContent.includes('is waiting')"); await p.until("document.querySelector('.offline')"); await net(false); await p.js("dispatchEvent(new Event('online'))"); await p.until("!document.querySelector('.offline')");
      await p.tap('.me'); await p.tap('.people button', 'Someone new'); await p.until("document.querySelector('.welcome input')"); await p.js("document.querySelector('.welcome input').focus()"); await p.send('Input.insertText', { text: 'Sam' }); for (let i = 0; i < 5; i++) await p.tap('.btn', 'Next'); await p.tap('.btn', 'Deal my first workout'); await badge('Sam');
      must(await p.js("return !document.querySelector('.resume')"), 'Sam got the workout of Robin'); for (const end = Date.now() + 5000; s.store.profiles().length < 3 && Date.now() < end;) await sleep(50); must(s.store.profiles().length === 3 && s.store.profile(ID).name === 'Robin' && s.store.profile(KIM).name === 'Kim', 'Sam was saved wrongly');
      // It asks again at the next start, and not once this device was told to stop. Nobody is asked in the middle of a workout.
      await again(); await last('Sam'); await p.tap('.people button', 'Robin'); await badge('Robin'); await p.tap('.resume'); await p.until("document.querySelector('.play')"); await again(); must(await p.js("return !!document.querySelector('.play')"), 'It asks in the middle of a workout');
      await p.js("location.hash = '#/settings'"); await p.until("document.querySelector('.settings')"); const ask = "[...document.querySelectorAll('.switch')].find(l => l.textContent.startsWith('Ask who'))?.querySelector('input')"; must(await p.js(`return ${ask}.checked`), 'Asking is off with three people');
      await p.js(`${ask}.click()`); await p.js("location.hash = ''"); await badge('Robin'); await again(); await badge('Robin'); must(!p.errors.length, p.errors.join('\n'));
      // One person is never asked, and has nothing to switch off.
      for (const x of s.store.profiles()) if (x.id !== ID) s.store.dropProfile(x.id);
      await p.js("localStorage.removeItem('onebell.device')"); await again(); await badge('Robin'); await p.js("location.hash = '#/settings'"); await p.until("document.querySelector('.settings')"); must(await p.js(`return !${ask}`), 'One person can be asked who is training');
    } finally { await p.shot(`${shots}/walk-people-last.png`).catch(() => {}); await p.close(); s.close(); }
  },
  /** Everything that can be set is on one page: also what used to need a movement or a running camera. */
  async settings(browser) {
    const s = await serve('settings'); fillStore(s.store); s.store.saveProfile(ID, { ...people()[0][1], hidden: ['snatch'], liked: ['swing'], knows: ['get-up'] });
    const cams = "navigator.mediaDevices.getUserMedia = async () => new MediaStream(); navigator.mediaDevices.enumerateDevices = async () => ['Front', 'Back'].map(n => ({ kind: 'videoinput', deviceId: n.toLowerCase(), label: n }));";
    try {
      await Promise.all(Object.entries({ phone: {}, dark: { dark: true }, wide: { width: 1280, height: 800 } }).map(async ([name, options]) => {
        const p = await browser.page({ url: `${s.url}#/settings`, ...options, before: `${AS_ROBIN} ${cams}` });
        await p.until("document.querySelector('.settings')"); await sleep(300); await p.shot(`${shots}/walk-settings-${name}.png`);
        await p.js("[...document.querySelectorAll('.switch')].find(l => l.textContent.startsWith('Camera')).querySelector('input').click()"); await p.until("document.querySelector('[aria-label=\"Which camera\"]')");
        for (const [part, id] of [['Exercises', 'moves'], ['Camera', 'camera']]) { await p.tap('.jump .chip', part); await p.until(`(() => { const top = document.querySelector('#part-${id}').getBoundingClientRect().top, end = scrollY + innerHeight >= document.documentElement.scrollHeight - 2; return document.activeElement.closest('section')?.id === 'part-${id}' && top >= 50 && (top < 90 || end); })()`); await sleep(200); await p.shot(`${shots}/walk-settings-${name}-${id}.png`); }
        await check(p, `${name} settings`);
        if (name === 'phone') {
          await p.tap('[aria-label="Which camera"] .chip', 'Back'); await p.until("JSON.parse(localStorage.getItem('onebell.device')).lens === 'back'"); await p.tap('[aria-label="Look of the bell"] .chip', 'Chalk');
          for (const title of ['Moves you left out', 'Moves you want more often', 'Moves you knew already']) { await p.tap(`[aria-label^="${title}"] .chip`); await p.until(`!document.querySelector('[aria-label^="${title}"]')`); }
          const saved = () => { const x = s.store.profile(ID); return x.skin === 'chalk' && !x.hidden.length && !x.liked.length && !x.knows.length; }; for (const end = Date.now() + 5000; !saved() && Date.now() < end;) await sleep(50); must(saved(), `Saved wrongly: ${JSON.stringify(s.store.profile(ID))}`);
        }
        await p.close();
      }));
    } finally { s.close(); }
  },
  /** Compare the same recorded result across screen sizes without needing a camera. */
  async pace(browser) {
    const s = await serve('pace'); fillStore(s.store);
    const w = build(s.store.profile(ID), [], { format: 'test:swing-5', seed: 'walk' }), play = start(w);
    play.i = play.list.findIndex(x => x.count); play.t = 150; play.workout = w;
    const p = await browser.page({ url: `${s.url}#/play`, before: `${AS_ROBIN} localStorage.setItem('onebell.play', ${JSON.stringify(JSON.stringify(play))}); localStorage.setItem('onebell.workout', ${JSON.stringify(JSON.stringify(w))});` });
    try {
      await p.until("document.querySelector('.pace')?.textContent.includes('by now')");
      await p.tap('.play footer .btn', 'Go on');
      for (const [width, height] of [[375, 667], [844, 390], [1280, 800]]) {
        await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 700 });
        await sleep(300);
        await p.shot(`${shots}/walk-pace-${width}.png`);
        await check(p, `pace at ${width}`);
        must(await p.js("const box = q => document.querySelector(q).getBoundingClientRect(); return box('.pace').bottom < box('.play footer').top && box('.play .now').top >= box('.play header').bottom - 1"), `Pace overlaps controls at ${width}`);
      }
    } finally { await p.close(); s.close(); }
  },
  /** Read from across the room: how long it still goes on, what is work and what is a pause, and nothing small or cut off on any screen. */
  async distance(browser) {
    const s = await serve('distance'); fillStore(s.store);
    const rounds = build(s.store.profile(ID), [], { format: 'density', minutes: 20, seed: 'walk' }), sets = build(s.store.profile(ID), [], { format: 'pairs', minutes: 20, seed: 'walk' });
    const at = (w, test, more = {}) => { const play = start(w); play.i = play.list.findIndex(test); must(play.i >= 0, 'No such step'); return { ...play, workout: w, ...more }; }, main = w => w.blocks.findIndex(b => b.kind === 'main'), long = (w, test) => { const all = start(w).list.filter(test), name = x => MOVES[x.move].name.length; return x => x === undefined ? null : test(x) && name(x) === Math.max(...all.map(name)); };
    const scenes = {
      rounds: at(rounds, long(rounds, x => x.do === 'work' && x.block === main(rounds) && x.round === 4), { inBlock: 400 }),
      set: at(sets, long(sets, x => x.do === 'work' && x.block === main(sets) && x.side)),
      rest: at(sets, x => x.do === 'rest' && !x.shift && !x.section && x.seconds > 10), last: at(sets, x => x.do === 'rest' && !x.shift && !x.section && x.seconds > 10), ready: at(sets, x => x.do === 'ready' && !x.shift), warm: at(sets, x => x.do === 'work' && x.soft),
      floor: at(sets, x => !!x.shift && !x.section), section: at(sets, x => !!x.section),
    };
    scenes.last.t = scenes.last.list[scenes.last.i].seconds - 4.9; const wrong = [];
    try {
      await Promise.all(Object.entries(scenes).map(async ([name, play]) => {
        const p = await browser.page({ url: `${s.url}#/play`, dark: name === 'warm', before: `${FAST(0.02)} ${AS_ROBIN} localStorage.setItem('onebell.play', ${JSON.stringify(JSON.stringify(play))}); localStorage.setItem('onebell.workout', ${JSON.stringify(JSON.stringify(play.workout))});` });
        try {
          await p.until("document.querySelector('.play .banner b')?.textContent === 'Paused'"); await p.tap('.play footer .btn', 'Go on'); const pause = !['rounds', 'set', 'warm'].includes(name);
          for (const [width, height] of [[375, 667], [390, 844], [844, 390], [1280, 720], [1280, 800], [820, 1180]]) {
            await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 900 }); await sleep(400); await p.shot(`${shots}/walk-distance-${name}-${width}x${height}.png`);
            const where = `${name} at ${width} x ${height}`, banner = await p.js("return document.querySelector('.banner b')?.textContent ?? null"); await check(p, where);
            must(banner === { rest: 'Rest', floor: play.list[play.i].do === 'ready' && play.list[play.i].seconds <= 5 ? 'Get ready' : 'Rest', section: 'Rest', ready: 'Get ready', last: 'Get ready' }[name] || (!pause && banner === null), `${where}: the banner says ${banner}`);
            if (name === 'rounds') must(await p.js("return /^\\d+:\\d\\d left$/.test(document.querySelector('.cap.total')?.textContent) && parseFloat(getComputedStyle(document.querySelector('.cap.total b')).fontSize) >= 34"), `${where}: no clock for the rounds`);
            const bad = await p.js("const box = e => e.getBoundingClientRect(), foot = box(document.querySelector('.play footer')), top = box(document.querySelector('.play > header')).bottom, out = []; for (const e of document.querySelectorAll('.now :is(.phase, h1, .side, .number b, .number small, .cap, .pace, .tip), .banner :is(b, p)')) { const r = box(e), size = parseFloat(getComputedStyle(e).fontSize), name = e.className || e.tagName; if (!e.textContent || !r.width) continue; if (size < 17.5) out.push(`${name} is small: ${size}`); if (r.bottom > foot.top + 1 || r.top < top - 1 || r.left < 0 || r.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2 && e.clientWidth || (() => { const hold = e.closest('.banner'), words = document.createRange(); words.selectNodeContents(e); const w = words.getBoundingClientRect(), h = hold && box(hold); return w.left < -1 || w.right > innerWidth + 1 || h && (w.left < h.left || w.right > h.right || r.bottom > h.bottom + 1 || r.top < h.top - 1); })()) out.push(`${name} is cut off`); } if (box(document.querySelector('.stage .view')).height < 90) out.push('the figure is too small'); return out.join()"); if (bad) wrong.push(`${where}: ${bad}`);
          }
        } finally { await p.close(); }
      })); must(!wrong.length, wrong.join('\n'));
    } finally { s.close(); }
  },
  /** A challenge asks for a number, and beats the old record. */
  async challenge(browser) {
    const s = await serve('challenge'); fillStore(s.store); const p = await browser.page({ url: `${s.url}#/progress`, before: `${FAST(16)} ${AS_ROBIN}` });
    try {
      await p.tap('.tests .btn', 'Try');
      await p.until("document.querySelector('.best input')?.checked");
      await p.tap('.best .switch'); await p.until("JSON.parse(localStorage.getItem('onebell.workout')).showPace === false");
      await p.tap('[aria-label="Bell"] .chip', '12 kg'); await p.until("document.querySelector('.best')?.innerText.includes('first target')");
      await p.tap('[aria-label="Bell"] .chip', '16 kg'); await p.until("document.querySelector('.best input')?.checked === false");
      await p.tap('.best .switch'); await p.tap('.sticky .btn', 'Start');
      for (const end = Date.now() + 240000; !(await p.js("return !!document.querySelector('.feels')"));) { must(Date.now() < end, 'The challenge did not end'); await p.js("const d = document.querySelector('.play'), b = [...document.querySelectorAll('.play footer button')]; if (d?.dataset.paused === 'true') b[1].click(); else if (d && d.dataset.phase !== 'work') b[2].click()"); await sleep(150); }
      for (const value of ['0', '1.5', '2001', '']) {
        await p.js(`const input = document.querySelector('.ask input'); input.value = '${value}'; input.dispatchEvent(new Event('input', { bubbles: true }));`);
        await p.until("document.querySelectorAll('.feels button:disabled').length === 3");
      }
      await p.js("document.querySelector('.ask input').focus()"); await p.send('Input.insertText', { text: '321' }); await p.tap('.feels button', 'Hard'); await p.until("document.querySelector('.result h1')?.textContent === 'New record' || document.querySelector('.result h1')?.textContent.startsWith('Level')");
      await p.until("document.querySelector('.gains')?.textContent.includes('above your previous best')");
      must(s.store.sessions(ID).some(x => x.format === 'test:swing-5' && x.score === 321), 'The record was not saved'); must(!p.errors.length, p.errors.join('\n'));
    } finally { await p.close(); s.close(); }
  },
  /** A workout in front of the camera. There is nobody in the pipeline, so the figure of the app does the squats: a film of it takes the place of the camera. */
  async camera(browser) {
    const slow = 300; // Seconds. The film waits for the coach, so on a slow or hot computer a squat takes 20 seconds and not three.
    const s = await serve('camera'); fillStore(s.store);
    const squats = more => ({ do: 'work', move: 'goblet-squat', side: null, ...more }), w = { ...build(s.store.profile(ID), [], { format: 'pairs', minutes: 8, seed: 'walk' }), picks: ['goblet-squat'], blocks: [{ name: 'Squats', kind: 'main', steps: [squats({ reps: 3 }), { do: 'rest', seconds: 6 }, squats({ seconds: 10 })] }] };
    const me = AS_ROBIN, mirror = "document.querySelector('.mirror[data-status=on] canvas')?.dataset.speed", number = "document.querySelector('.play .number')?.innerText.replace(/\\s+/g, ' ')";
    const p = await browser.page({ url: `${s.url}#/moves/goblet-squat`, before: `${me} localStorage.setItem('onebell.play', ${JSON.stringify(JSON.stringify({ ...start(w), workout: w }))}); ${FILM}` });
    // The verdict is for reading, the pictures are for correcting: it never lies on them.
    const clear = async where => { const on = await p.js("const v = document.querySelector('.verdict')?.getBoundingClientRect(); if (!v) return 'no verdict'; return ['.mirror', '.stage .view'].filter(q => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && Math.min(v.right, r.right) > Math.max(v.left, r.left) + 1 && Math.min(v.bottom, r.bottom) > Math.max(v.top, r.top) + 1; }).join()"); must(!on, `The verdict lies on ${on} (${where})`); };
    try {
      await p.until("document.querySelector('.demo .view canvas')"); await sleep(500); const taken = await p.js(`return record(${duration(MOVES['goblet-squat'].frames) / 0.35})`); must(taken > 50, `Only ${taken} pictures of the figure`);
      // On the page for practice first: it counts, and finds nothing wrong.
      await p.tap('.btn', 'Try it'); await p.tap('.watch-page .btn', 'Start the camera'); await p.until(mirror, slow); await p.until("Number(document.querySelector('.watch-page .number b')?.textContent) >= 2", slow);
      await p.until("document.querySelector('.verdict[data-kind=clean]')", slow).catch(async e => { throw new Error(`The squats of the figure are not clean: ${await p.js("return document.querySelector('.watch-text').innerText.replace(/\\s+/g, ' ')")}\n${e.message}`); }); await clear('practice'); await p.shot(`${shots}/walk-camera-practice.png`); await check(p, 'practice');
      // Then somebody gets lazy, and is told so in one word.
      await p.js('window.shallow = true'); await p.until("document.querySelector('.verdict:is([data-kind=fault], [data-kind=half])')?.innerText.includes('Deeper')", slow); await p.shot(`${shots}/walk-camera-fault.png`); must(await p.js("return document.querySelector('.marks [data-kind=fault], .marks [data-kind=half]') && !document.querySelector('.chain')"), 'The chain goes on after a mistake'); await check(p, 'practice with a mistake'); await p.js('window.shallow = false');
      const size = (width, height) => p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 700 }); await size(1280, 800); await sleep(300); await p.shot(`${shots}/walk-camera-practice-wide.png`); await check(p, 'wide practice');
      // On a phone, upright and on its side, with and without the bar of the browser: everything that is read from three steps away is in view, above the menu.
      for (const [w, h, under] of [[854, 300, 24], [854, 364, 0], [932, 430, 0], [412, 768, 24], [375, 667, 0]]) {
        await size(w, h); await p.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: under } }); await p.js('scrollTo(0, 0)'); await sleep(300); await p.shot(`${shots}/walk-camera-practice-${w}x${h}.png`); await check(p, `practice at ${w} x ${h}`);
        const out = await p.js("const box = q => document.querySelector(q).getBoundingClientRect(), menu = box('.tabs'), low = menu.top > 0 ? menu.top : innerHeight, edge = innerWidth > innerHeight ? box('.watch-page .glass').right : 0; return ['.mirror', '.back .icon', 'h1', '.number', '.tip.say', '.row'].filter(q => { const r = box(`.watch-page ${q}`); return r.width < 20 || r.top < 0 || r.bottom > low || (q !== '.mirror' && r.left < edge); }).join()"); must(!out, `Out of view at ${w} x ${h}: ${out}`);
      }
      await p.send('Emulation.setSafeAreaInsetsOverride', { insets: {} }); await size(390, 844); await p.tap('.watch-page .btn', 'Stop');
      // Squats where a press was asked for: not counted, and it says why.
      await p.js("location.hash = '#/watch/press'"); await p.until("document.querySelector('.watch-page h1')?.textContent .includes('ress')"); await p.tap('.watch-page .btn', 'Start the camera'); await p.until("document.querySelector('.verdict[data-kind=lost]')", slow); await p.shot(`${shots}/walk-camera-lost.png`); must(await p.js("return /match the exercise/.test(document.querySelector('.tip.say').textContent)"), 'It does not say what is wrong'); await check(p, 'practice with another exercise'); await p.tap('.watch-page .btn', 'Stop');
      await p.js("location.hash = ''"); await p.tap('.resume'); await p.until("document.querySelector('.play')"); await p.tap('.play header .round[aria-label^="Count"]'); await p.tap('.play footer .btn'); await p.until(mirror, slow);
      await size(1280, 800); await sleep(250);
      const overlap = await p.js("const a = document.querySelector('.play .mirror').getBoundingClientRect(), b = document.querySelector('.play .stage .view').getBoundingClientRect(); return Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top)");
      must(!overlap, 'Side-by-side camera and figure overlap at 1280px');
      // The set ends without a tap, once the third repetition is done.
      await p.until(`/^[12] of 3/.test(${number})`, slow); await p.js(`window.speed = ${mirror}`); await p.shot(`${shots}/walk-camera-set.png`); await check(p, 'player with camera'); await p.until("document.querySelector('.play .verdict')", slow); await clear('workout'); await p.shot(`${shots}/walk-camera-verdict.png`); await p.until("document.querySelector('.play')?.dataset.phase === 'rest'", slow); await p.shot(`${shots}/walk-camera-rest.png`);
      await p.until("/rep/.test(document.querySelector('.play .cap')?.textContent)", slow); await size(1280, 800); await sleep(200); await p.shot(`${shots}/walk-camera-wide.png`);
      await p.until("document.querySelector('.feels')", slow); await sleep(300); must(await p.js('return stream.getTracks().every(t => t.readyState === "ended")'), 'The camera is still on after the workout'); await p.tap('.feels button', 'Just right'); await p.until("document.querySelector('.result')?.innerText.includes('What the camera saw')"); await sleep(800); await p.shot(`${shots}/walk-camera-result.png`); await check(p, 'result with camera');
      const saved = s.store.sessions(ID).find(x => x.seen), [seen] = saved?.seen ?? []; const [speed, shown] = await p.js('return [window.speed, window.shown]'), missed = shown - (seen?.reps - 3);
      // The set on time may end in the middle of a squat, and that one doesn't count.
      must(seen?.move === 'goblet-squat' && missed < 2 && missed > -0.5 && seen.clean >= seen.reps - 1 && saved.items[0].reps === seen.reps, `The camera counted wrongly (${speed}, 3 and ${shown.toFixed(1)} squats shown): ${JSON.stringify(saved)}`); console.log(`   ${seen.reps} squats counted, ${seen.clean} clean, 3 and ${shown.toFixed(1)} shown, ${speed} a look`);
    } catch (e) { s.close(); throw e; } finally { await p.shot(`${shots}/walk-camera-last.png`).catch(() => {}); await p.close(); }
    // Whoever says no to the camera gets told what to do.
    const no = await browser.page({ url: `${s.url}#/watch/goblet-squat`, before: `${me} navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); };` });
    try { await no.tap('.watch-page .btn', 'Start the camera'); await no.until("/allow/i.test(document.querySelector('.tip.say')?.textContent)"); await no.shot(`${shots}/walk-camera-no.png`); await check(no, 'no camera'); } finally { await no.close(); s.close(); }
  },
};
const fillStore = store => { for (const [id, x] of people()) store.saveProfile(id, x); for (const [id, x] of history()) store.saveSession(id, ID, x); };
async function everything(browser, name, options) {
  const s = await serve(name); fillStore(s.store);
  try {
    const pages = ['', 'moves', 'moves/get-up', 'moves/box-breathing', 'watch/goblet-squat', 'body', 'progress', 'evidence', 'settings', 'who'], some = k => Promise.all([0, 1, 2].slice(0, k).map(async () => { for (let hash; (hash = pages.shift()) !== undefined;) {
      const p = await browser.page({ url: `${s.url}#/${hash}`, ...options, before: AS_ROBIN });
      await p.until("document.querySelector('main h1')"); await sleep(500); await check(p, `${name} ${hash || 'today'}`); await p.close();
    } }));
    await some(2);
    const p = await browser.page({ url: s.url, ...options }); await p.until("document.querySelector('.people')"); await check(p, `${name} people`); await p.close();
  } finally { s.close(); }
}

const only = process.argv.slice(2), browser = await launch(), chosen = Object.entries(plays).filter(([n]) => !only.length || only.includes(n));
const failed = [], run = async ([name, f]) => { const from = Date.now(); try { await f(browser); console.log(`ok ${name} (${Math.round((Date.now() - from) / 1000)} s)`); } catch (e) { failed.push(`FAILED ${name}: ${e.stack.slice(0, 1500)}`); } };
// Early finish, voice, breathing and camera work in real time, so they need the computer for themselves. The others share it, six at a time: with more, a slow computer misses its cues.
const alone = chosen.filter(([n]) => ['early', 'voice', 'breath', 'camera'].includes(n)), shared = chosen.filter(c => !alone.includes(c));
await Promise.all(Array.from({ length: 6 }, async () => { for (let next; (next = shared.shift());) await run(next); })); for (const next of alone) await run(next);
await browser.close(); rmSync(dir, { recursive: true, force: true });
if (failed.length) { process.exitCode = 1; console.error(failed.join('\n')); }
