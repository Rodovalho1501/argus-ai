import { nowIso, transaction } from '../db-utils.js';
import { conflict, forbidden, notFound } from '../errors.js';
import { validate } from '../validation.js';
import { TICKET_SELECT, toTicket } from './tickets.js';

const AGENT_SELECT = `
  SELECT a.*,
         m.name     AS model_name,
         m.provider AS model_provider,
         m.url      AS model_url,
         u.name     AS owner_name,
         (SELECT MAX(id) FROM tickets t WHERE t.agent_id = a.id) AS last_ticket_id
    FROM agents a
    JOIN models m ON m.id = a.model_id
    JOIN users  u ON u.id = a.owner_id`;

const AGENT_RULES = {
  name: { label: 'o nome do agente', required: true, min: 3, max: 80 },
  modelId: { label: 'o modelo de IA', type: 'id' },
  description: { label: 'o que o agente faz', required: true, min: 10, max: 300 },
  instructions: { label: 'as instruções', required: true, min: 20, max: 20000 },
};

export function createAgentService(db, catalog) {
  const ticketsOf = (agentId) =>
    db.prepare(`${TICKET_SELECT} WHERE t.agent_id = ? ORDER BY t.id DESC`).all(agentId).map(toTicket);

  function toAgent(row) {
    const tickets = ticketsOf(row.id);
    const latestTicket = tickets[0] ?? null;
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      instructions: row.instructions,
      status: row.status,
      model: { id: row.model_id, name: row.model_name, provider: row.model_provider, url: row.model_url },
      owner: { id: row.owner_id, name: row.owner_name },
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      latestTicket,
      tickets,
      canResubmit: row.status === 'vetado' && Boolean(latestTicket?.allowResubmit),
    };
  }

  function find(id) {
    const row = db.prepare(`${AGENT_SELECT} WHERE a.id = ?`).get(id);
    if (!row) throw notFound('Agente não encontrado.');
    return toAgent(row);
  }

  function openTicket(agentId, user, data, createdAt) {
    db.prepare(
      `INSERT INTO tickets (agent_id, submitted_by, agent_name, description, instructions, model_id, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'aberto', ?)`,
    ).run(agentId, user.id, data.name, data.description, data.instructions, data.modelId, createdAt);
  }

  return {
    /** Agentes do usuário, do envio mais recente para o mais antigo. */
    listMine(user) {
      return db
        .prepare(`${AGENT_SELECT} WHERE a.owner_id = ? ORDER BY last_ticket_id DESC`)
        .all(user.id)
        .map(toAgent);
    },

    /** Agentes validados, visíveis para todos os usuários. */
    listReleased() {
      return db
        .prepare(`${AGENT_SELECT} WHERE a.status = 'liberado' ORDER BY last_ticket_id DESC`)
        .all()
        .map(toAgent);
    },

    /** Dono, revisores e (quando liberado) qualquer usuário podem ver o agente. */
    getVisible(user, id) {
      const agent = find(id);
      const allowed = agent.owner.id === user.id || agent.status === 'liberado' || user.role === 'revisor';
      if (!allowed) throw notFound('Agente não encontrado.');
      return agent;
    },

    submit(user, input) {
      const data = validate(input, AGENT_RULES);
      catalog.get(data.modelId);
      const now = nowIso();

      const id = transaction(db, () => {
        const { lastInsertRowid } = db
          .prepare(
            `INSERT INTO agents (owner_id, name, description, instructions, model_id, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, 'em_revisao', ?, ?)`,
          )
          .run(user.id, data.name, data.description, data.instructions, data.modelId, now, now);
        const agentId = Number(lastInsertRowid);
        openTicket(agentId, user, data, now);
        return agentId;
      });

      return find(id);
    },

    /** Edita um agente vetado e abre um novo ticket de revisão. */
    resubmit(user, id, input) {
      const agent = find(id);
      if (agent.owner.id !== user.id) throw forbidden('Apenas quem enviou o agente pode reenviá-lo.');
      if (agent.status !== 'vetado') throw conflict('Apenas agentes vetados podem ser editados e reenviados.');
      if (!agent.canResubmit) throw conflict('O revisor não permitiu uma nova revisão para este agente.');

      const data = validate(input, AGENT_RULES);
      catalog.get(data.modelId);
      const now = nowIso();

      transaction(db, () => {
        db.prepare(
          `UPDATE agents
              SET name = ?, description = ?, instructions = ?, model_id = ?, status = 'em_revisao', updated_at = ?
            WHERE id = ?`,
        ).run(data.name, data.description, data.instructions, data.modelId, now, id);
        openTicket(id, user, data, now);
      });

      return find(id);
    },
  };
}
