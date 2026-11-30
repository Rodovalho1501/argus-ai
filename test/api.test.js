import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { openDatabase } from '../src/db.js';
import { seedIfEmpty } from '../src/seed.js';

// IDs dos perfis de demonstração (ver src/seed.js)
const MARYA = 1; // usuária
const BRENO = 2; // usuário
const KAREN = 3; // revisora

let server;
let baseUrl;

before(async () => {
  const db = openDatabase(':memory:');
  seedIfEmpty(db);
  server = createApp(db).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

/** Cliente HTTP com cookie de sessão próprio. */
async function login(userId) {
  const res = await fetch(`${baseUrl}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  });
  assert.equal(res.status, 201);
  const cookie = res.headers.get('set-cookie').split(';')[0];

  return async (method, path, body) => {
    const response = await fetch(`${baseUrl}/api${path}`, {
      method,
      headers: { cookie, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = response.status === 204 ? null : await response.json();
    return { status: response.status, data };
  };
}

const validAgent = {
  name: 'Resumo de reuniões',
  modelId: 1,
  description: 'Resume reuniões internas em tópicos e próximos passos.',
  instructions: '# Resumo de reuniões\n\nResuma a transcrição em tópicos objetivos e liste os próximos passos.',
};

describe('autenticação', () => {
  test('rotas protegidas exigem sessão', async () => {
    const res = await fetch(`${baseUrl}/api/agents`);
    assert.equal(res.status, 401);
  });

  test('lista perfis de demonstração e retorna o usuário logado', async () => {
    const users = await (await fetch(`${baseUrl}/api/users`)).json();
    assert.equal(users.length, 4);
    const api = await login(MARYA);
    const { data } = await api('GET', '/me');
    assert.equal(data.name, 'Marya Laura Menezes');
    assert.equal(data.initials, 'ML');
  });
});

describe('fluxo de governança', () => {
  test('envio abre ticket e deixa o agente em revisão', async () => {
    const api = await login(MARYA);
    const { status, data } = await api('POST', '/agents', validAgent);
    assert.equal(status, 201);
    assert.equal(data.status, 'em_revisao');
    assert.equal(data.latestTicket.status, 'aberto');
  });

  test('valida campos obrigatórios', async () => {
    const api = await login(MARYA);
    const { status, data } = await api('POST', '/agents', { name: 'x' });
    assert.equal(status, 400);
    assert.ok(data.fields.name);
    assert.ok(data.fields.modelId);
    assert.ok(data.fields.instructions);
  });

  test('revisor não pode revisar o próprio agente', async () => {
    const karen = await login(KAREN);
    const { data: agent } = await karen('POST', '/agents', { ...validAgent, name: 'Agente da revisora' });
    const { status } = await karen('POST', `/tickets/${agent.latestTicket.id}/decision`, {
      decision: 'validar',
      justification: 'Tudo certo por aqui.',
    });
    assert.equal(status, 403);
  });

  test('usuário comum não acessa a fila nem cadastra modelos', async () => {
    const api = await login(BRENO);
    assert.equal((await api('GET', '/tickets')).status, 403);
    assert.equal((await api('POST', '/models', { provider: 'X', name: 'Y', url: 'https://x.y' })).status, 403);
  });

  test('vetar → editar e reenviar → validar libera para todos', async () => {
    const marya = await login(MARYA);
    const karen = await login(KAREN);

    const { data: agent } = await marya('POST', '/agents', { ...validAgent, name: 'Agente com ajuste' });

    const veto = await karen('POST', `/tickets/${agent.latestTicket.id}/decision`, {
      decision: 'vetar',
      justification: 'Precisa remover dados pessoais.',
      caveats: 'Use apenas dados internos.',
      allowResubmit: true,
    });
    assert.equal(veto.status, 200);
    assert.equal(veto.data.status, 'vetado');

    const resent = await marya('PUT', `/agents/${agent.id}`, { ...validAgent, name: 'Agente com ajuste' });
    assert.equal(resent.status, 200);
    assert.equal(resent.data.status, 'em_revisao');
    assert.equal(resent.data.tickets.length, 2);

    const approve = await karen('POST', `/tickets/${resent.data.latestTicket.id}/decision`, {
      decision: 'validar',
      justification: 'Ajustes feitos.',
      caveats: 'Revise antes de compartilhar.',
    });
    assert.equal(approve.status, 200);

    const breno = await login(BRENO);
    const { data: released } = await breno('GET', '/agents?scope=released');
    assert.ok(released.some((a) => a.id === agent.id && a.status === 'liberado'));
    assert.equal((await breno('GET', `/agents/${agent.id}`)).status, 200);
  });

  test('veto sem nova revisão bloqueia o reenvio', async () => {
    const breno = await login(BRENO);
    const { data: agents } = await breno('GET', '/agents');
    const triagem = agents.find((a) => a.name === 'Triagem de currículos');
    assert.equal(triagem.canResubmit, false);
    const { status } = await breno('PUT', `/agents/${triagem.id}`, validAgent);
    assert.equal(status, 409);
  });

  test('agente em revisão não é visível para outros usuários', async () => {
    const marya = await login(MARYA);
    const { data: agent } = await marya('POST', '/agents', { ...validAgent, name: 'Agente privado' });
    const breno = await login(BRENO);
    assert.equal((await breno('GET', `/agents/${agent.id}`)).status, 404);
  });

  test('ticket já revisado não pode ser decidido de novo', async () => {
    const karen = await login(KAREN);
    const { status } = await karen('POST', '/tickets/1/decision', { decision: 'vetar', justification: 'Mudei de ideia.' });
    assert.equal(status, 409);
  });
});

describe('catálogo', () => {
  test('revisor cadastra e remove modelo não utilizado', async () => {
    const karen = await login(KAREN);
    const created = await karen('POST', '/models', { provider: 'Mistral', name: 'Large 3', url: 'https://chat.mistral.ai' });
    assert.equal(created.status, 201);
    assert.equal((await karen('POST', '/models', { provider: 'mistral', name: 'large 3', url: 'https://x.y' })).status, 409);
    assert.equal((await karen('DELETE', `/models/${created.data.id}`)).status, 204);
  });

  test('modelo em uso não pode ser removido', async () => {
    const karen = await login(KAREN);
    assert.equal((await karen('DELETE', '/models/1')).status, 409);
  });

  test('endereço precisa ser http(s)', async () => {
    const karen = await login(KAREN);
    const { status, data } = await karen('POST', '/models', { provider: 'A', name: 'B', url: 'javascript:alert(1)' });
    assert.equal(status, 400);
    assert.ok(data.fields.url);
  });
});
