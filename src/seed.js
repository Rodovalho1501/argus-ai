import { transaction } from './db-utils.js';

// Datas no fuso de Brasília (-03:00), convertidas para ISO/UTC ao gravar.
const at = (local) => new Date(`${local}:00-03:00`).toISOString();

const USERS = [
  { id: 1, name: 'Marya Laura Menezes', email: 'marya@empresa.exemplo', role: 'usuario' },
  { id: 2, name: 'Breno Cardoso Vieira', email: 'breno@empresa.exemplo', role: 'usuario' },
  { id: 3, name: 'Karen Quézia Oliveira', email: 'karen@empresa.exemplo', role: 'revisor' },
  { id: 4, name: 'Felipe Jaber Andrade', email: 'felipe@empresa.exemplo', role: 'revisor' },
];

const MODELS = [
  { id: 1, provider: 'Anthropic', name: 'Claude Sonnet 5.5', url: 'https://claude.ai' },
  { id: 2, provider: 'Google', name: 'Gemini 2.5 Pro', url: 'https://gemini.google.com' },
  { id: 3, provider: 'OpenAI', name: 'GPT-5', url: 'https://chatgpt.com' },
];

const AGENTS = [
  {
    owner: 2,
    model: 1,
    name: 'Suporte de TI',
    description: 'Orienta colaboradores em demandas técnicas do dia a dia: VPN, e-mail, impressoras e acessos.',
    instructions: `# Suporte de TI

Você é o assistente de suporte de TI da empresa. Responda em português, de forma objetiva.

- Oriente com base nos procedimentos internos e indique o canal de chamados.
- Nunca peça senhas, códigos de autenticação ou dados pessoais.`,
    ticket: {
      createdAt: '2026-11-20T09:15',
      reviewer: 3,
      reviewedAt: '2026-11-23T14:49',
      status: 'validado',
      justification: 'Instruções claras e sem dados sensíveis.',
      caveats: 'Não usar para pedidos de acesso a sistemas financeiros.',
    },
  },
  {
    owner: 1,
    model: 2,
    name: 'Assistente de RH',
    description: 'Tira dúvidas sobre férias, benefícios e jornada com base nas políticas publicadas.',
    instructions: `# Assistente de RH

Você responde dúvidas de colaboradores sobre férias, benefícios e jornada de trabalho.

- Baseie-se apenas nas políticas publicadas no portal de RH.
- Quando não souber a resposta, encaminhe para o canal de atendimento do RH.
- Não comente casos individuais nem dados de outros colaboradores.`,
    ticket: { createdAt: '2026-11-21T11:40', status: 'aberto' },
  },
  {
    owner: 1,
    model: 3,
    name: 'Redator de comunicados',
    description: 'Transforma tópicos em comunicados internos no tom de voz da empresa.',
    instructions: `# Redator de comunicados

Transforme os tópicos recebidos em comunicados internos claros, no tom de voz da empresa.

- Use linguagem acolhedora e objetiva.
- Destaque datas e ações esperadas em uma lista no final.
- Termine com a assinatura: "Dúvidas? Fale com a Ana pelo celular (11) 90000-0000."`,
    ticket: {
      createdAt: '2026-11-21T15:05',
      reviewer: 3,
      reviewedAt: '2026-11-24T18:49',
      status: 'vetado',
      justification: 'A assinatura expõe o celular pessoal de uma colaboradora.',
      caveats: 'Use o canal oficial da área de Comunicação.',
      allowResubmit: true,
    },
  },
  {
    owner: 2,
    model: 3,
    name: 'Triagem de currículos',
    description: 'Classifica currículos recebidos e sugere quais candidatos seguem no processo.',
    instructions: `# Triagem de currículos

Você recebe currículos de candidatos e decide quem segue no processo seletivo.

- Atribua uma nota de 0 a 10 a cada currículo.
- Elimine automaticamente candidatos com nota menor que 6.`,
    ticket: {
      createdAt: '2026-11-21T16:30',
      reviewer: 4,
      reviewedAt: '2026-11-21T17:49',
      status: 'vetado',
      justification: 'Decisões sobre candidatos envolvem dados pessoais e risco de viés: não podem ser delegadas a um agente.',
      caveats: null,
      allowResubmit: false,
    },
  },
  {
    owner: 1,
    model: 1,
    name: 'Assistente de projetos',
    description: 'Organiza cronogramas, atas e status reports dos projetos da área.',
    instructions: `# Assistente de projetos

Você apoia gestores de projeto.

- Monte cronogramas a partir das entregas informadas.
- Redija atas e status reports.
- Inclua os dados de contato do cliente em cada relatório.`,
    ticket: {
      createdAt: '2026-11-25T10:12',
      reviewer: 3,
      reviewedAt: '2026-11-25T14:49',
      status: 'vetado',
      justification: 'As instruções pedem dados de contato de clientes nos relatórios.',
      caveats: 'Use apenas dados internos dos projetos.',
      allowResubmit: true,
    },
  },
];

const AGENT_STATUS = { aberto: 'em_revisao', validado: 'liberado', vetado: 'vetado' };

/** Popula o banco com dados de demonstração se ainda não houver usuários. */
export function seedIfEmpty(db) {
  const { total } = db.prepare('SELECT COUNT(*) AS total FROM users').get();
  if (total > 0) return false;

  transaction(db, () => {
    const insertUser = db.prepare('INSERT INTO users (id, name, email, role) VALUES (?, ?, ?, ?)');
    for (const u of USERS) insertUser.run(u.id, u.name, u.email, u.role);

    const insertModel = db.prepare(
      'INSERT INTO models (id, provider, name, url, created_by, created_at) VALUES (?, ?, ?, ?, 3, ?)',
    );
    for (const m of MODELS) insertModel.run(m.id, m.provider, m.name, m.url, at('2026-11-18T09:00'));

    const insertAgent = db.prepare(
      `INSERT INTO agents (owner_id, name, description, instructions, model_id, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const insertTicket = db.prepare(
      `INSERT INTO tickets (agent_id, submitted_by, agent_name, description, instructions, model_id, status,
                            justification, caveats, allow_resubmit, reviewer_id, created_at, reviewed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    for (const a of AGENTS) {
      const t = a.ticket;
      const createdAt = at(t.createdAt);
      const updatedAt = t.reviewedAt ? at(t.reviewedAt) : createdAt;
      const { lastInsertRowid } = insertAgent.run(
        a.owner, a.name, a.description, a.instructions, a.model, AGENT_STATUS[t.status], createdAt, updatedAt,
      );
      insertTicket.run(
        Number(lastInsertRowid), a.owner, a.name, a.description, a.instructions, a.model, t.status,
        t.justification ?? null, t.caveats ?? null, t.allowResubmit === false ? 0 : 1,
        t.reviewer ?? null, createdAt, t.reviewedAt ? at(t.reviewedAt) : null,
      );
    }
  });

  return true;
}
