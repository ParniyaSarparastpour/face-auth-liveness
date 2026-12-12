import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DB_PATH } from './config.js';

if (DB_PATH !== ':memory:') {
  mkdirSync(dirname(DB_PATH), { recursive: true });
}
const db = new DatabaseSync(DB_PATH);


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
    active_live    INTEGER,
    correlation    REAL,
    lag_ms         REAL,
    speech_ratio   REAL,
    mouth_motion   REAL,
    signals        TEXT,
    scores         TEXT,
    evaluation     TEXT,
    server_ms            REAL,
    active_method        TEXT,
    hand_target          INTEGER,
    hand_hold_ms         REAL,
    hand_correct_samples INTEGER,
    created_at           TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);



const NEW_COLUMNS = [
  ['passive_score', 'REAL'],
  ['matched', 'INTEGER'],
  ['live', 'INTEGER'],
  ['active_live', 'INTEGER'],
  ['correlation', 'REAL'],
  ['lag_ms', 'REAL'],
  ['speech_ratio', 'REAL'],
  ['mouth_motion', 'REAL'],
  ['signals', 'TEXT'],
  ['scores', 'TEXT'],
  ['evaluation', 'TEXT'],
  ['server_ms', 'REAL'],

  // Hand gesture challenge columns.
  ['active_method', 'TEXT'],
  ['hand_target', 'INTEGER'],
  ['hand_hold_ms', 'REAL'],
  ['hand_correct_samples', 'INTEGER'],
];

const columns = db.prepare(
  'PRAGMA table_info(attempts)'
).all().map((c) => c.name);

for (const [name, type] of NEW_COLUMNS) {
  if (!columns.includes(name)) {
    db.exec(
      `ALTER TABLE attempts ADD COLUMN ${name} ${type}`
    );
  }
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


const json = (value) => (value ? JSON.stringify(value) : null);


export function logAttempt({
  userId,
  distance,
  threshold,
  accepted,
  clientTimeMs,
  passiveScore,
  matched,
  live,
  active,
  activeMethod = 'voice',
  signals,
  decision,
  evaluation,
  serverMs,
}) {
  const hand = activeMethod === 'hand'
    ? active
    : null;

  db.prepare(
    `INSERT INTO attempts (
      user_id,
      distance,
      threshold,
      accepted,
      client_time_ms,
      passive_score,
      matched,
      live,
      active_live,
      correlation,
      lag_ms,
      speech_ratio,
      mouth_motion,
      signals,
      scores,
      evaluation,
      server_ms,
      active_method,
      hand_target,
      hand_hold_ms,
      hand_correct_samples
    )
    VALUES (
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?
    )`,
  ).run(
    userId,
    distance,
    threshold,
    accepted ? 1 : 0,
    clientTimeMs ?? null,
    passiveScore ?? null,
    matched ? 1 : 0,
    live ? 1 : 0,
    active ? (active.live ? 1 : 0) : null,
    active?.correlation ?? null,
    active?.lagMs ?? null,
    active?.speechRatio ?? null,
    active?.mouthMotion ?? null,
    json(signals),
    json(decision),
    json(evaluation),
    serverMs ?? null,
    activeMethod,
    hand?.target ?? null,
    hand?.holdMs ?? null,
    hand?.correctSamples ?? null,
  );
}


export function listAttempts() {
  return db.prepare('SELECT * FROM attempts ORDER BY id').all();
}