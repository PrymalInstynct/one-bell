// The web server: a small JSON API and the built app. No dependencies.
import { createServer } from 'node:http';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { Bad, checkProfile, checkSession, isId } from './check.js';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
// 'wasm-unsafe-eval' lets the page run the pose model it brings along, and no other code.
const SAFE = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' data: blob:; frame-src https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin', // YouTube refuses to play without a referrer
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
  'Cross-Origin-Resource-Policy': 'same-origin',
};
const LIMIT = 256 * 1024;

/** Parses a Host header into lowercase host/hostname parts, or null when missing or malformed. */
function parseHost(raw) {
  if (typeof raw !== 'string' || !raw || /[\s/?#@\\]/.test(raw)) return null;
  const u = URL.parse(`http://${raw}`);
  if (!u || u.pathname !== '/' || u.username || u.password) return null;
  return { host: u.host, hostname: u.hostname, raw: raw.toLowerCase() };
}

/** True only when Origin is a valid http(s) origin whose host matches the request Host header. */
function sameOrigin(originHeader, hostHeader) {
  const origin = URL.parse(originHeader);
  if (!origin || (origin.protocol !== 'http:' && origin.protocol !== 'https:')) return false;
  const reqHost = parseHost(hostHeader);
  if (!reqHost) return false;
  const expected = URL.parse(`${origin.protocol}//${reqHost.raw}`);
  return !!expected && origin.host === expected.host;
}

/** All files of the built app in memory, with a compressed copy of the text files. */
function loadFiles(dir) {
  const files = new Map();
  for (const name of readdirSync(dir, { recursive: true })) {
    const path = join(dir, name);
    // Reason: lstatSync avoids following symlinks outside dist.
    if (!lstatSync(path).isFile()) continue;
    const type = TYPES[extname(path)] ?? 'application/octet-stream', body = readFileSync(path);
    files.set(`/${relative(dir, path)}`, { type, body, zip: /text|json|svg|wasm/.test(type) ? gzipSync(body) : null });
  }
  return files;
}

export function createApp({ store, dist, version = { version: 'dev', commit: 'dev' }, hosts = [] }) {
  const files = dist ? loadFiles(dist) : new Map();
  const allowed = new Set(hosts.map(h => h.trim().toLowerCase()).filter(Boolean));
  const send = (res, status, body, headers = {}) => {
    const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
    res.writeHead(status, { ...SAFE, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers, 'Content-Length': Buffer.byteLength(data) });
    res.end(res.req.method === 'HEAD' ? undefined : data);
  };
  const read = async req => {
    const len = Number(req.headers['content-length']);
    if (Number.isFinite(len) && len > LIMIT) throw Object.assign(new Error('Too large'), { status: 413 });
    const parts = []; let size = 0;
    for await (const p of req) { size += p.length; if (size > LIMIT) throw Object.assign(new Error('Too large'), { status: 413 }); parts.push(p); }
    try { return JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { throw new Bad('Send valid JSON'); }
  };

  async function api(req, res, path, url) {
    const segments = path.split('/').slice(2), [, id, , sid] = segments, method = req.method, write = method !== 'GET' && method !== 'HEAD';
    // Reject cross-site browser requests and same-site cross-origin writes using Fetch Metadata when present.
    const site = req.headers['sec-fetch-site']?.toLowerCase();
    if (site && (write ? site !== 'same-origin' && site !== 'none' : site === 'cross-site')) return send(res, 403, { error: 'Wrong origin' });
    // Other websites can't write here: browsers need our permission to send JSON across sites, and we never give it.
    if (write && method !== 'DELETE' && !/^application\/json\b/i.test(req.headers['content-type'] ?? '')) return send(res, 415, { error: 'Send JSON' });
    if (write && req.headers.origin && !sameOrigin(req.headers.origin, req.headers.host)) return send(res, 403, { error: 'Wrong origin' });
    const shapeOf = segments.map((seg, i) => (i === 1 || i === 3 ? (isId(seg) ? ':id' : '?') : seg));
    const is = (m, ...shape) => m === method && shapeOf.length === shape.length && shape.every((s, i) => shapeOf[i] === s);
    const found = x => (x ? send(res, 200, { ok: true }) : send(res, 404, { error: 'Not found' }));

    if (is('GET', 'profiles')) return send(res, 200, store.profiles());
    if (is('GET', 'household')) return send(res, 200, store.household(Number(url.searchParams.get('since')) || 0));
    if (is('PUT', 'profiles', ':id')) { store.saveProfile(id, checkProfile(await read(req))); return send(res, 200, store.profile(id)); }
    if (is('DELETE', 'profiles', ':id')) return found(store.dropProfile(id));
    if (is('GET', 'profiles', ':id', 'sessions')) return send(res, 200, store.sessions(id));
    if (is('GET', 'profiles', ':id', 'export')) { const profile = store.profile(id); return profile ? send(res, 200, JSON.stringify({ app: 'one-bell', profile, sessions: store.sessions(id) }, null, 2), { 'Content-Disposition': 'attachment; filename="one-bell.json"' }) : found(false); }
    if (is('PUT', 'profiles', ':id', 'sessions', ':id')) {
      const data = checkSession(await read(req));
      if (!store.profile(id)) return found(false);
      return store.saveSession(sid, id, data) ? send(res, 200, { ok: true }) : send(res, 409, { error: 'This workout belongs to someone else' });
    }
    if (is('DELETE', 'profiles', ':id', 'sessions', ':id')) return found(store.dropSession(sid, id));
    return send(res, 404, { error: 'Not found' });
  }

  const server = createServer(async (req, res) => {
    try {
      // Reason: require origin-form paths starting with a single slash to prevent protocol-relative URL parsing and 500s.
      if (!req.url || !req.url.startsWith('/') || req.url.startsWith('//')) return send(res, 400, { error: 'Bad request' });
      const url = URL.parse(req.url, 'http://app');
      if (!url) return send(res, 400, { error: 'Bad request' });
      const path = url.pathname, readOnly = req.method === 'GET' || req.method === 'HEAD';
      if (path === '/healthz') {
        if (!readOnly) return send(res, 405, { error: 'Not allowed' }, { Allow: 'GET, HEAD' });
        return store.check() ? send(res, 200, 'ok', { 'Content-Type': 'text/plain' }) : send(res, 503, 'unavailable', { 'Content-Type': 'text/plain' });
      }
      if (allowed.size) {
        const host = parseHost(req.headers.host);
        if (!host || (!allowed.has(host.hostname) && !allowed.has(host.hostname.replace(/^\[|\]$/g, '')))) return send(res, 421, { error: 'Unknown host name' });
      }
      if (path === '/version.json') {
        if (!readOnly) return send(res, 405, { error: 'Not allowed' }, { Allow: 'GET, HEAD' });
        return send(res, 200, version);
      }
      if (path.startsWith('/api/')) return await api(req, res, path, url);
      if (!readOnly) return send(res, 405, { error: 'Not allowed' }, { Allow: 'GET, HEAD' });
      const file = files.get(path === '/' ? '/index.html' : path);
      if (!file) return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' });
      const zip = file.zip && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
      return send(res, 200, zip ? file.zip : file.body, { 'Content-Type': file.type, Vary: 'Accept-Encoding', 'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', ...(zip && { 'Content-Encoding': 'gzip' }) });
    } catch (e) {
      const status = e instanceof Bad ? 400 : e.status ?? 500;
      if (status === 500) console.error(e);
      if (!res.headersSent) send(res, status, { error: status === 500 ? 'Something went wrong' : e.message }, status === 413 ? { Connection: 'close' } : {});
    }
  });
  server.headersTimeout = 15_000;
  server.requestTimeout = 30_000;
  server.keepAliveTimeout = 5_000;
  return server;
}
