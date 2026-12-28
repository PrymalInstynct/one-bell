import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openStore } from './store.js';

const { PORT = 8080, DB = './onebell.db', ALLOWED_HOSTS = '' } = process.env;
const root = fileURLToPath(new URL('..', import.meta.url)), dist = `${root}dist`, info = `${root}version.json`;
const store = openStore(DB);
const server = createApp({ store, dist: existsSync(dist) ? dist : undefined, version: existsSync(info) ? JSON.parse(readFileSync(info)) : undefined, hosts: ALLOWED_HOSTS.split(',').map(s => s.trim()).filter(Boolean) });
server.listen(Number(PORT), () => console.log(`One Bell listens on port ${PORT}`));
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => { server.close(() => { store.close(); process.exit(0); }); server.closeIdleConnections(); setTimeout(() => process.exit(0), 3000).unref(); });
