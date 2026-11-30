import { nowIso, transaction } from '../db-utils.js';
import { conflict, forbidden, notFound } from '../errors.js';
import { validate } from '../validation.js';
import { TICKET_SELECT, toTicket } from './tickets.js';

export function createReviewService(db) {
  function find(id) {
    const row = db.prepare(`${TICKET_SELECT} WHERE t.id = ?`).get(id);
    if (!row) throw notFound('Ticket não encontrado.');
    return toTicket(row);
  }

  /** Última decisão anterior para o mesmo agente — dá contexto ao revisor. */
  function previousDecision(ticket) {
    const row = db
      .prepare(`${TICKET_SELECT} WHERE t.agent_id = ? AND t.id < ? AND t.status <> 'aberto' ORDER BY t.id DESC LIMIT 1`)
      .get(ticket.agentId, ticket.id);
    return row ? toTicket(row) : null;
  }

  return {
    /** Fila de tickets abertos, do mais antigo para o mais novo. */
    listQueue() {
      return db
        .prepare(`${TICKET_SELECT} WHERE t.status = 'aberto' ORDER BY t.id ASC`)
        .all()
        .map(toTicket)
        .map((ticket) => ({ ...ticket, previous: previousDecision(ticket) }));
    },

    /** Últimas decisões tomadas. */
    listDecided(limit = 100) {
      return db
        .prepare(`${TICKET_SELECT} WHERE t.status <> 'aberto' ORDER BY t.reviewed_at DESC, t.id DESC LIMIT ?`)
        .all(limit)
        .map(toTicket);
    },

    /**
     * Valida ou veta um ticket aberto.
     * - Validar: o agente fica "liberado" para todos.
     * - Vetar: o agente fica "vetado"; o autor só pode reenviar se `allowResubmit`.
     */
    decide(user, ticketId, input) {
      const ticket = find(ticketId);
      if (ticket.status !== 'aberto') throw conflict('Este ticket já foi revisado.');
      if (ticket.submittedBy.id === user.id) throw forbidden('Você não pode revisar um agente enviado por você.');

      const data = validate(input, {
        decision: { label: 'validar ou vetar', type: 'enum', values: ['validar', 'vetar'] },
        justification: { label: 'a justificativa', required: true, min: 5, max: 500 },
        caveats: { label: 'as ressalvas', max: 500 },
        allowResubmit: { type: 'boolean', default: true },
      });

      const approved = data.decision === 'validar';
      const now = nowIso();

      transaction(db, () => {
        db.prepare(
          `UPDATE tickets
              SET status = ?, justification = ?, caveats = ?, allow_resubmit = ?, reviewer_id = ?, reviewed_at = ?
            WHERE id = ?`,
        ).run(
          approved ? 'validado' : 'vetado',
          data.justification,
          data.caveats,
          approved || data.allowResubmit ? 1 : 0,
          user.id,
          now,
          ticketId,
        );
        db.prepare('UPDATE agents SET status = ?, updated_at = ? WHERE id = ?').run(
          approved ? 'liberado' : 'vetado',
          now,
          ticket.agentId,
        );
      });

      return find(ticketId);
    },
  };
}
