// Works out the next version from the commit messages.
//   node scripts/release.js next      prints VERSION and writes notes.md (VERSION is empty when nothing changed for players)
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const FIRST = '1.0.0';
// Changes that never reach the image. Everything else gets a version, dependency updates included.
const QUIET = new Set(['ci', 'docs', 'test']);

const parse = message => {
  const [subject] = message.split('\n');
  const [, type = '', scope = '', bang = '', text = subject] = /^(\w+)(?:\(([^)]+)\))?(!)?: (.+)$/.exec(subject) ?? [];
  return { type, scope, text, breaking: Boolean(bang) || /^BREAKING CHANGE:/m.test(message) };
};

/** The version after `last` ("1.2.3", or null before the first release), or null when nothing needs a release. */
export function nextVersion(last, messages) {
  const changes = messages.map(parse).filter(c => c.breaking || !QUIET.has(c.type));
  if (!changes.length) return null;
  if (!last) return FIRST;
  const [major, minor, patch] = last.split('.').map(Number);
  if (changes.some(c => c.breaking)) return `${major + 1}.0.0`;
  if (changes.some(c => c.type === 'feat')) return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

/** Release notes in Markdown. */
export function notes(messages) {
  const groups = { New: [], Fixed: [], Other: [] };
  for (const c of messages.map(parse)) {
    if (QUIET.has(c.type) && !c.breaking) continue;
    const group = c.type === 'feat' ? 'New' : c.type === 'fix' ? 'Fixed' : 'Other';
    groups[group].push(`- ${c.breaking ? '**Breaking:** ' : ''}${c.scope ? `${c.scope}: ` : ''}${c.text}`);
  }
  return Object.entries(groups).filter(([, lines]) => lines.length)
    .map(([title, lines]) => `### ${title}\n\n${lines.join('\n')}\n`).join('\n');
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

function next() {
  const tag = git('tag', '--merged', 'HEAD', '--list', 'v*', '--sort=-v:refname').split('\n').find(t => /^v\d+\.\d+\.\d+$/.test(t));
  const log = git('log', '--no-merges', '--format=%B%x00', tag ? `${tag}..HEAD` : 'HEAD');
  const messages = log.split('\0').map(m => m.trim()).filter(Boolean);
  const version = nextVersion(tag?.slice(1) ?? null, messages);
  writeFileSync('notes.md', version ? notes(messages) : '');
  console.log(`VERSION=${version ?? ''}`);
}


if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === "next") next();
}
