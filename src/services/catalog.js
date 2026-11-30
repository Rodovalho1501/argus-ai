import { nowIso } from '../db-utils.js';
import { conflict, notFound } from '../errors.js';
import { validate } from '../validation.js';

export function toModel(row) {
  return { id: row.id, provider: row.provider, name: row.name, url: row.url, agentCount: row.agent_count ?? undefined };
}

export function createCatalogService(db) {
  return {
    list() {
      return db
        .prepare(
          `SELECT m.*, (SELECT COUNT(*) FROM agents a WHERE a.model_id = m.id) AS agent_count
             FROM models m
            ORDER BY m.provider COLLATE NOCASE, m.name COLLATE NOCASE`,
        )
        .all()
        .map(toModel);
    },

    get(id) {
      const row = db.prepare('SELECT * FROM models WHERE id = ?').get(id);
      if (!row) throw notFound('Modelo não encontrado.');
      return toModel(row);
    },

    create(user, input) {
      const data = validate(input, {
        provider: { label: 'o site', required: true, max: 60 },
        name: { label: 'o modelo', required: true, max: 80 },
        url: { label: 'o endereço', required: true, max: 200, url: true },
      });

      const duplicate = db
        .prepare('SELECT id FROM models WHERE provider = ? COLLATE NOCASE AND name = ? COLLATE NOCASE')
        .get(data.provider, data.name);
      if (duplicate) throw conflict('Este modelo já está cadastrado para este site.');

      const { lastInsertRowid } = db
        .prepare('INSERT INTO models (provider, name, url, created_by, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(data.provider, data.name, data.url, user.id, nowIso());
      return this.get(Number(lastInsertRowid));
    },

    remove(id) {
      this.get(id);
      const { used } = db
        .prepare(
          `SELECT (SELECT COUNT(*) FROM agents WHERE model_id = ?) + (SELECT COUNT(*) FROM tickets WHERE model_id = ?) AS used`,
        )
        .get(id, id);
      if (used > 0) throw conflict('Este modelo já foi usado por agentes e não pode ser removido.');
      db.prepare('DELETE FROM models WHERE id = ?').run(id);
    },
  };
}
