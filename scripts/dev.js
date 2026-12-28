// Development: the API on port 8092 and Vite with live reload on port 5173.
import { spawn } from 'node:child_process';
const run = (cmd, args, env = {}) => spawn(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } });
const all = [run('node', ['--watch-path=server', '--disable-warning=ExperimentalWarning', 'server/index.js'], { PORT: '8092', DB: './dev.db' }), run('npx', ['vite'])];
process.on('SIGINT', () => all.forEach(p => p.kill()));
