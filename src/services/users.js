import { notFound } from '../errors.js';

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
