import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DB_PATH } from './config.js';

mkdirSync(dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);

// users: one row per enrolled person, holding only the averaged embedding.
// attempts: one row per verification, kept for the evaluation (FAR/FRR, latency).
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    user_id    TEXT PRIMARY KEY,
    template   TEXT NOT NULL,
    samples    INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS attempts (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id        TEXT NOT NULL,
    distance       REAL NOT NULL,
    threshold      REAL NOT NULL,
    accepted       INTEGER NOT NULL,
    client_time_ms REAL,
    passive_score  REAL,
    matched        INTEGER,
    live           INTEGER,
    created_at     TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);


const columns = db.prepare('PRAGMA table_info(attempts)').all().map((c) => c.name);
for (const [name, type] of [['passive_score', 'REAL'], ['matched', 'INTEGER'], ['live', 'INTEGER']]) {
  if (!columns.includes(name)) db.exec(`ALTER TABLE attempts ADD COLUMN ${name} ${type}`);
}

export function saveUser(userId, template, samples) {
  db.prepare(
    `INSERT INTO users (user_id, template, samples) VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       template = excluded.template, samples = excluded.samples, created_at = datetime('now')`,
  ).run(userId, JSON.stringify(template), samples);
}

export function getTemplate(userId) {
  const row = db.prepare('SELECT template FROM users WHERE user_id = ?').get(userId);
  return row ? JSON.parse(row.template) : null;
}

export function listUsers() {
  return db.prepare('SELECT user_id, samples, created_at FROM users ORDER BY created_at').all();
}

export function deleteUser(userId) {
  db.prepare('DELETE FROM attempts WHERE user_id = ?').run(userId);
  return db.prepare('DELETE FROM users WHERE user_id = ?').run(userId).changes > 0;
}

export function logAttempt({ userId, distance, threshold, accepted, clientTimeMs, passiveScore, matched, live }) {
  db.prepare(
    `INSERT INTO attempts
       (user_id, distance, threshold, accepted, client_time_ms, passive_score, matched, live)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    userId, distance, threshold, accepted ? 1 : 0, clientTimeMs ?? null,
    passiveScore ?? null, matched ? 1 : 0, live ? 1 : 0,
  );
}

export function listAttempts() {
  return db.prepare('SELECT * FROM attempts ORDER BY id').all();
}