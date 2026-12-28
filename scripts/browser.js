// A small driver for Chromium over the DevTools protocol, so checks need no browser library.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export const sleep = ms => new Promise(ok => setTimeout(ok, ms));

export async function launch() {
  const dir = mkdtempSync(join(tmpdir(), 'bell-'));
  const chrome = spawn(process.env.CHROMIUM ?? 'chromium', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--remote-debugging-port=0',
    `--user-data-dir=${dir}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((ok, no) => {
    let text = '';
    chrome.stderr.on('data', d => { const m = /DevTools listening on (\S+)/.exec(text += d); if (m) ok(m[1]); });
    chrome.on('error', no); chrome.on('exit', () => no(new Error(`The browser did not start.\n${text}`)));
  });
  process.once('exit', () => chrome.kill('SIGKILL'));
  const socket = new WebSocket(address), calls = new Map(), ears = new Set();
  let count = 0;
  await new Promise((ok, no) => { socket.onopen = ok; socket.onerror = no; });
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data), call = calls.get(m.id);
    if (!call) return ears.forEach(f => f(m));
    calls.delete(m.id);
    if (m.error) call.no(new Error(m.error.message)); else call.ok(m.result);
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { calls.set(++count, { ok, no }); socket.send(JSON.stringify({ id: count, method, params, sessionId })); });
  return {
    page: options => Page.open(send, ears, options),
    async close() { socket.close(); const gone = new Promise(ok => chrome.once('exit', ok)); chrome.kill(); await gone; rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); },
  };
}

class Page {
  static async open(send, ears, { url, width = 390, height = 844, scale = 1, dark = false, before = '' }) {
    const p = new Page(), { browserContextId } = await send('Target.createBrowserContext');
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    p.errors = [];
    p.send = (method, params) => send(method, params, sessionId);
    const ear = m => {
      if (m.sessionId !== sessionId) return;
      if (m.method === 'Runtime.exceptionThrown') p.errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) p.errors.push(`${m.params.response.status} ${m.params.response.url}`);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') p.errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
    };
    ears.add(ear);
    p.close = async () => { ears.delete(ear); await send('Target.disposeBrowserContext', { browserContextId }); };
    await Promise.all([p.send('Page.enable'), p.send('Runtime.enable'), p.send('Network.enable')]);
    await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: width < 700 });
    await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] });
    if (before) await p.send('Page.addScriptToEvaluateOnNewDocument', { source: before });
    await p.send('Page.navigate', { url });
    return p;
  }
  async js(code) {
    const { result, exceptionDetails: e } = await this.send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true });
    if (e) throw new Error(e.exception?.description ?? e.text);
    return result.value;
  }
  async until(what, secs = 20) {
    for (const end = Date.now() + secs * 1000; ;) {
      const value = await this.js(`return ${what}`).catch(() => null);
      if (value) return value;
      if (this.errors.length) throw new Error(`Errors on the page:\n${this.errors.join('\n')}`);
      if (Date.now() > end) throw new Error([`Waited ${secs} s in vain for ${what}`, await this.js('return document.body.innerText.slice(0, 400)'), ...this.errors].join('\n'));
      await sleep(50);
    }
  }
  /** A real click on the first visible element that matches; `text` narrows it down. */
  async tap(css, text = '') {
    const find = `[...document.querySelectorAll(${JSON.stringify(css)})].find(e => e.checkVisibility() && !e.disabled && e.textContent.includes(${JSON.stringify(text)}))`;
    await this.until(`!!${find}`);
    // A sheet that still slides in moves away under the tap, and the button next to the right one gets hit. So whatever moves the element goes to its end first.
    const probe = () => this.js(`const e = ${find}; for (const a of document.getAnimations()) if (a.effect.target?.contains(e) && a.effect.getComputedTiming().endTime !== Infinity) a.finish(); e.scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y); return { x, y, free: e.contains(top) || top?.contains(e), top: top?.outerHTML.slice(0, 150) }`);
    // A page that has just opened still scrolls to its top, so look again before giving up.
    let at = await probe();
    for (let i = 0; !at.free && i < 10; i++) { await sleep(100); at = await probe(); }
    if (!at.free) throw new Error(`${css} ${text} cannot be tapped: ${at.top} is in the way`);
    for (const type of ['mousePressed', 'mouseReleased']) await this.send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount: 1 });
  }
  async shot(path, full = false) {
    mkdirSync(dirname(path), { recursive: true });
    const { data } = await this.send('Page.captureScreenshot', { captureBeyondViewport: full });
    writeFileSync(path, Buffer.from(data, 'base64'));
  }
}
