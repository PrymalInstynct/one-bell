// People and their workouts in one SQLite file.
import { DatabaseSync } from 'node:sqlite';

/** Each entry takes the database one version further. Never change an old one, add a new one. */
const MIGRATIONS = [
  `CREATE TABLE profiles (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL) STRICT;
   CREATE TABLE sessions (id TEXT PRIMARY KEY, profile TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, ended INTEGER NOT NULL, data TEXT NOT NULL) STRICT;
   CREATE INDEX sessions_by_profile ON sessions (profile, ended);`,
];

export function openStore(path, { maxProfiles = 100, maxSessions = 20000 } = {}) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000; PRAGMA trusted_schema = OFF;');
  const version = db.prepare('PRAGMA user_version').get().user_version;
  if (version > MIGRATIONS.length) throw new Error(`The database has version ${version}, this app only knows ${MIGRATIONS.length}. Start a newer app.`);
  for (let i = version; i < MIGRATIONS.length; i++) {
    db.exec('BEGIN');
    try { db.exec(MIGRATIONS[i]); db.exec(`PRAGMA user_version = ${i + 1}`); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  const q = {
    profiles: db.prepare('SELECT id, data FROM profiles ORDER BY rowid'),
    profile: db.prepare('SELECT id, data FROM profiles WHERE id = ?'),
    profileCount: db.prepare('SELECT count(*) AS n FROM profiles'),
    saveProfile: db.prepare('INSERT INTO profiles (id, data, updated) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data, updated = excluded.updated'),
    dropProfile: db.prepare('DELETE FROM profiles WHERE id = ?'),
    sessions: db.prepare('SELECT id, data FROM sessions WHERE profile = ? ORDER BY ended'),
    sessionCount: db.prepare('SELECT count(*) AS n FROM sessions WHERE profile = ?'),
    owner: db.prepare('SELECT profile FROM sessions WHERE id = ?'),
    saveSession: db.prepare('INSERT INTO sessions (id, profile, ended, data) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET ended = excluded.ended, data = excluded.data WHERE sessions.profile = excluded.profile'),
    dropSession: db.prepare('DELETE FROM sessions WHERE id = ? AND profile = ?'),
    since: db.prepare('SELECT profile, data FROM sessions WHERE ended >= ? ORDER BY ended'),
  };
  const row = r => r && { ...JSON.parse(r.data), id: r.id };
  const full = msg => { throw Object.assign(new Error(msg), { status: 507 }); };
  return {
    profiles: () => q.profiles.all().map(row),
    profile: id => row(q.profile.get(id)),
    saveProfile: (id, data) => { if (!q.profile.get(id) && q.profileCount.get().n >= maxProfiles) full('Too many profiles'); q.saveProfile.run(id, JSON.stringify(data), Date.now()); },
    dropProfile: id => q.dropProfile.run(id).changes > 0,
    sessions: id => q.sessions.all(id).map(row),
    /** False when the id already belongs to someone else. */
    saveSession: (id, profile, data) => {
      const o = q.owner.get(id);
      if (o && o.profile !== profile) return false;
      if (!o && q.sessionCount.get(profile).n >= maxSessions) full('Too many workouts');
      return q.saveSession.run(id, profile, data.ended, JSON.stringify(data)).changes > 0;
    },
    dropSession: (id, profile) => q.dropSession.run(id, profile).changes > 0,
    /** What the household did since then, without details. */
    household: since => q.since.all(since).map(r => { const { ended, seconds, format, title } = JSON.parse(r.data); return { profile: r.profile, ended, seconds, format, title }; }),
    check: () => db.prepare('SELECT count(*) AS n FROM profiles').get().n >= 0,
    close: () => db.close(),
  };
}
