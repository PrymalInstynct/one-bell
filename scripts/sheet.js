// Pictures of poses: node scripts/sheet.js out.png 'ids=swing&angles=60,90' [width]   (needs `npx vite --port 5199`)
import { launch } from './browser.js';
const jobs = process.argv.slice(2), browser = await launch();
await Promise.all(jobs.map(async job => {
  const [path, query, width = 1300] = job.split('|');
  const p = await browser.page({ url: `http://127.0.0.1:5199/sheet.html?${query}`, width: Number(width), height: 400 });
  await p.until('document.body?.dataset.ready', 50);
  await p.shot(path, true); if (p.errors.length) console.log(path, p.errors.slice(0, 3)); await p.close();
}));
await browser.close();
