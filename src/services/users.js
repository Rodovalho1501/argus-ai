import { randomBytes } from 'node:crypto';
import { nowIso } from '../db.js';
import { notFound } from '../errors.js';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

export function toUser(row) {
  return { id: row.id, name: row.name, email: row.email, role: row.role, initials: initials(row.name) };
}

export function createUserService(db) {
  return {
    list() {
      return db.prepare('SELECT * FROM users ORDER BY role DESC, name').all().map(toUser);
    },

    get(id) {
      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
      if (!row) throw notFound('Usuário não encontrado.');
      return toUser(row);
    },
  };
}

export function createSessionService(db) {
  return {
    create(userId) {
      const token = randomBytes(32).toString('base64url');
      db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, userId, nowIso());
      return token;
    },

    /** Retorna o usuário da sessão, ou null se o token for inválido/expirado. */
    resolve(token) {
      const row = db
        .prepare('SELECT u.*, s.created_at AS session_created FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?')
        .get(token);
      if (!row) return null;
      if (Date.now() - Date.parse(row.session_created) > SESSION_TTL_MS) {
        this.destroy(token);
        return null;
      }
      return toUser(row);
    },

    destroy(token) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    },

    maxAgeSeconds: SESSION_TTL_MS / 1000,
  };
}
