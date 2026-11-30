/** Consulta e mapeamento compartilhados de tickets de revisão. */

export const TICKET_SELECT = `
  SELECT t.*,
         s.name     AS submitter_name,
         r.name     AS reviewer_name,
         m.name     AS model_name,
         m.provider AS model_provider,
         m.url      AS model_url
    FROM tickets t
    JOIN users  s ON s.id = t.submitted_by
    JOIN models m ON m.id = t.model_id
    LEFT JOIN users r ON r.id = t.reviewer_id`;

export function toTicket(row) {
  return {
    id: row.id,
    agentId: row.agent_id,
    status: row.status,
    agentName: row.agent_name,
    description: row.description,
    instructions: row.instructions,
    model: { id: row.model_id, name: row.model_name, provider: row.model_provider, url: row.model_url },
    submittedBy: { id: row.submitted_by, name: row.submitter_name },
    reviewer: row.reviewer_id ? { id: row.reviewer_id, name: row.reviewer_name } : null,
    justification: row.justification,
    caveats: row.caveats,
    allowResubmit: Boolean(row.allow_resubmit),
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at,
  };
}
