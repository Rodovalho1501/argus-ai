import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id     INTEGER PRIMARY KEY,
  name   TEXT NOT NULL,
  email  TEXT NOT NULL UNIQUE,
  role   TEXT NOT NULL CHECK (role IN ('usuario', 'revisor'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token       TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL
);

-- Catálogo de modelos de IA permitidos (cadastrado apenas por revisores).
CREATE TABLE IF NOT EXISTS models (
  id          INTEGER PRIMARY KEY,
  provider    TEXT NOT NULL,
  name        TEXT NOT NULL,
  url         TEXT NOT NULL,
  created_by  INTEGER REFERENCES users(id),
  created_at  TEXT NOT NULL,
  UNIQUE (provider, name)
);

-- Estado atual de cada agente.
CREATE TABLE IF NOT EXISTS agents (
  id            INTEGER PRIMARY KEY,
  owner_id      INTEGER NOT NULL REFERENCES users(id),
  name          TEXT NOT NULL,
  description   TEXT NOT NULL,
  instructions  TEXT NOT NULL,
  model_id      INTEGER NOT NULL REFERENCES models(id),
  status        TEXT NOT NULL CHECK (status IN ('em_revisao', 'vetado', 'liberado')),
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

-- Cada envio/reenvio abre um ticket com uma cópia (snapshot) do agente enviado.
CREATE TABLE IF NOT EXISTS tickets (
  id              INTEGER PRIMARY KEY,
  agent_id        INTEGER NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  submitted_by    INTEGER NOT NULL REFERENCES users(id),
  agent_name      TEXT NOT NULL,
  description     TEXT NOT NULL,
  instructions    TEXT NOT NULL,
  model_id        INTEGER NOT NULL REFERENCES models(id),
  status          TEXT NOT NULL CHECK (status IN ('aberto', 'validado', 'vetado')),
  justification   TEXT,
  caveats         TEXT,
  allow_resubmit  INTEGER NOT NULL DEFAULT 1,
  reviewer_id     INTEGER REFERENCES users(id),
  created_at      TEXT NOT NULL,
  reviewed_at     TEXT
);

CREATE INDEX IF NOT EXISTS idx_agents_owner   ON agents(owner_id);
CREATE INDEX IF NOT EXISTS idx_agents_status  ON agents(status);
CREATE INDEX IF NOT EXISTS idx_tickets_agent  ON tickets(agent_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
`;

export function openDatabase(path = ':memory:') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON;');
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);
  return db;
}

/** Executa `fn` dentro de uma transação, desfazendo tudo em caso de erro. */
export function transaction(db, fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export const nowIso = () => new Date().toISOString();
