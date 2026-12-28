// Pictures of the main screens, for looking at: node scripts/screens.js [folder] [phone|wide] [dark]. Needs a built app.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/app.js';
import { openStore } from '../server/store.js';
import { launch, sleep } from './browser.js';
import { AS_ROBIN, ID, SID, people, history } from './sample.js';

const [out = 'shots', size = 'phone', theme = 'light'] = process.argv.slice(2), only = process.env.ONLY?.split(',');
const store = openStore(join(mkdtempSync(join(tmpdir(), 'bell-db-')), 'x.db'));
for (const [id, p] of people()) store.saveProfile(id, p);
for (const [id, s] of history()) store.saveSession(id, ID, s);
store.saveSession(SID, people()[1][0], { ...history().at(-1)[1], ended: Date.now() - 3600e3 });
const server = createApp({ store, dist: 'dist', version: { version: '0.0.0' } }).listen(0, '127.0.0.1');
await new Promise(ok => server.once('listening', ok));
const base = `http://127.0.0.1:${server.address().port}/`, browser = await launch(), dims = size === 'wide' ? { width: 1360, height: 860 } : { width: 390, height: 844 };
const pages = { today: '', moves: 'moves', swing: 'moves/swing', snatch: 'moves/snatch', body: 'body', progress: 'progress', evidence: 'evidence', settings: 'settings' };
const errors = [];
await Promise.all(Object.entries(pages).filter(([n]) => !only || only.includes(n)).map(async ([name, hash], i) => {
  await sleep(i * 150);
  const p = await browser.page({ url: `${base}#/${hash}`, ...dims, dark: theme === 'dark', before: AS_ROBIN });
  await p.until("document.querySelector('h1')"); await sleep(3500);
  const wide = await p.js('return document.documentElement.scrollWidth - innerWidth'); if (wide > 0) errors.push(`${name}: ${wide}px too wide`);
  await p.shot(`${out}/${name}-${size}-${theme}.png`); if (['progress', 'today', 'swing'].includes(name)) { await p.js('scrollTo(0, 1e5)'); await sleep(1200); await p.shot(`${out}/${name}-end-${size}-${theme}.png`); }
  errors.push(...p.errors.map(e => `${name}: ${e}`)); await p.close();
}));
await browser.close(); server.close(); store.close();
console.log(errors.length ? errors.join('\n') : 'No errors');
