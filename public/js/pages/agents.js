import { api } from '../api.js';
import {
  agentBadge,
  emptyState,
  errorBox,
  esc,
  formatDate,
  loadingRow,
  modelCell,
  openModal,
  reviewSummary,
  setBusy,
  showFieldErrors,
  ticketBadge,
  toast,
} from '../ui.js';

let activeTab = 'mine';

export async function renderAgents(page, ctx) {
  page.innerHTML = `
    <div class="page-head">
      <div>
        <p class="eyebrow">Espaço de trabalho</p>
        <h1>Agentes</h1>
        <p class="lead">Envie seus agentes para revisão. Depois de validados por um revisor, ficam liberados para todos.</p>
      </div>
      <button class="btn btn-primary btn-lg" id="new-agent">+ Enviar agente</button>
    </div>
    <section class="card">
      <div class="tabs" role="tablist" aria-label="Lista de agentes">
        <button class="tab" role="tab" data-tab="mine">Meus agentes</button>
        <button class="tab" role="tab" data-tab="released">Liberados para todos</button>
      </div>
      <div id="agents-list" role="tabpanel"></div>
    </section>`;

  const list = page.querySelector('#agents-list');
  let agents = [];

  async function load() {
    page.querySelectorAll('.tab').forEach((tab) => {
      const selected = tab.dataset.tab === activeTab;
      tab.classList.toggle('active', selected);
      tab.setAttribute('aria-selected', String(selected));
    });
    list.innerHTML = loadingRow;
    try {
      agents = activeTab === 'mine' ? await api.myAgents() : await api.releasedAgents();
      if (!ctx.isCurrent()) return;
      list.innerHTML = activeTab === 'mine' ? mineTable(agents) : releasedTable(agents);
    } catch (error) {
      list.innerHTML = errorBox(error);
    }
  }

  page.querySelector('.tabs').addEventListener('click', (event) => {
    const tab = event.target.closest('[data-tab]');
    if (!tab || tab.dataset.tab === activeTab) return;
    activeTab = tab.dataset.tab;
    load();
  });

  page.querySelector('#new-agent').addEventListener('click', () =>
    openAgentForm({
      onSaved() {
        toast('Agente enviado: ticket aberto para revisão.');
        activeTab = 'mine';
        load();
        ctx.refreshPending();
      },
    }),
  );

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const agent = agents.find((a) => a.id === Number(button.dataset.id));
    if (!agent) return;

    if (button.dataset.action === 'view') openAgentDetails(agent);
    if (button.dataset.action === 'resubmit') {
      openAgentForm({
        agent,
        onSaved() {
          toast('Agente reenviado: um novo ticket foi aberto para revisão.');
          load();
          ctx.refreshPending();
        },
      });
    }
  });

  await load();
}

// ---- Tabelas --------------------------------------------------------------

function mineTable(agents) {
  if (!agents.length) {
    return emptyState('Você ainda não enviou agentes', 'Use “+ Enviar agente” para mandar o primeiro para revisão.');
  }
  return `
    <table class="table">
      <thead><tr>
        <th>Agente</th><th>Modelo</th><th>Status</th><th>Resposta da revisão</th><th class="col-actions">Ações</th>
      </tr></thead>
      <tbody>
        ${agents
          .map(
            (a) => `
          <tr>
            <td data-label="Agente" class="col-agent"><strong class="agent-name">${esc(a.name)}</strong><span class="muted">${esc(a.description)}</span></td>
            <td data-label="Modelo" class="col-model">${modelCell(a.model)}</td>
            <td data-label="Status">${agentBadge(a.status)}</td>
            <td data-label="Resposta da revisão" class="col-review">${reviewSummary(a.latestTicket)}</td>
            <td data-label="Ações" class="col-actions">
              <div class="actions">
                <button class="link-btn" data-action="view" data-id="${a.id}">Ver</button>
                ${a.canResubmit ? `<button class="link-btn" data-action="resubmit" data-id="${a.id}">Editar e reenviar</button>` : ''}
              </div>
            </td>
          </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;
}

function releasedTable(agents) {
  if (!agents.length) {
    return emptyState('Nenhum agente liberado ainda', 'Quando um revisor validar um agente, ele aparece aqui para todos.');
  }
  return `
    <table class="table">
      <thead><tr>
        <th>Agente</th><th>Modelo</th><th>Enviado por</th><th>Ressalvas</th><th class="col-actions">Ações</th>
      </tr></thead>
      <tbody>
        ${agents
          .map(
            (a) => `
          <tr>
            <td data-label="Agente" class="col-agent"><strong class="agent-name">${esc(a.name)}</strong><span class="muted">${esc(a.description)}</span></td>
            <td data-label="Modelo" class="col-model">${modelCell(a.model)}</td>
            <td data-label="Enviado por" class="col-owner">${esc(a.owner.name)}</td>
            <td data-label="Ressalvas" class="col-review">${a.latestTicket?.caveats ? `<span class="caveat">${esc(a.latestTicket.caveats)}</span>` : '<span class="muted">Sem ressalvas.</span>'}</td>
            <td data-label="Ações" class="col-actions"><div class="actions"><button class="link-btn" data-action="view" data-id="${a.id}">Ver instruções</button></div></td>
          </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;
}

// ---- Detalhes -------------------------------------------------------------

export function openAgentDetails(agent) {
  const [latest, ...older] = agent.tickets;
  const history = older.length
    ? `<details class="history">
         <summary>Histórico de revisões (${older.length})</summary>
         <ol>${older
           .map(
             (t) => `<li><div class="review-head"><strong>Ticket #${t.id}</strong>${ticketBadge(t.status)}<span class="meta">${formatDate(t.reviewedAt ?? t.createdAt)}</span></div>
                     ${t.justification ? `<p>${esc(t.justification)}</p>` : ''}
                     ${t.caveats ? `<p class="caveat">Ressalvas: ${esc(t.caveats)}</p>` : ''}
                     ${t.reviewer ? `<p class="meta">${esc(t.reviewer.name)}</p>` : ''}</li>`,
           )
           .join('')}</ol>
       </details>`
    : '';

  openModal({
    title: esc(agent.name),
    size: 'lg',
    content: `
      <div class="modal-status">${agentBadge(agent.status)}</div>
      <dl class="details">
        <div><dt>Modelo</dt><dd>${esc(agent.model.name)} · ${esc(agent.model.provider)}</dd></div>
        <div><dt>Enviado por</dt><dd>${esc(agent.owner.name)}</dd></div>
        <div class="span-2"><dt>Descrição</dt><dd>${esc(agent.description)}</dd></div>
        <div class="span-2"><dt>Instruções</dt><dd><pre class="code">${esc(agent.instructions)}</pre></dd></div>
      </dl>
      ${latest ? `<div class="ticket-box">${reviewSummary(latest)}</div>` : ''}
      ${history}`,
    footer: '<button class="btn btn-ghost" data-close>Fechar</button>',
  });
}

// ---- Formulário de envio / reenvio -----------------------------------------

async function openAgentForm({ agent, onSaved }) {
  let models;
  try {
    models = await api.models();
  } catch (error) {
    toast(error.message, 'danger');
    return;
  }

  const isResubmit = Boolean(agent);
  const veto = agent?.latestTicket;
  const options = models
    .map(
      (m) =>
        `<option value="${m.id}" ${agent?.model.id === m.id ? 'selected' : ''}>${esc(m.name)} · ${esc(m.provider)}</option>`,
    )
    .join('');

  const { el, close } = openModal({
    title: isResubmit ? `Editar e reenviar “${esc(agent.name)}”` : 'Enviar agente',
    size: 'lg',
    content: `
      ${
        isResubmit
          ? `<div class="alert alert-danger">Vetado no ticket #${veto.id}: ${esc(veto.justification)}
               ${veto.caveats ? `<br />Ressalvas: ${esc(veto.caveats)}` : ''}</div>`
          : ''
      }
      ${models.length ? '' : '<div class="alert alert-warn">Nenhum modelo cadastrado. Peça a um revisor para cadastrar em “Sites e modelos”.</div>'}
      <form id="agent-form" class="form" novalidate>
        <div class="form-row">
          <div class="field">
            <label for="f-name">Nome do agente <span aria-hidden="true">*</span></label>
            <input id="f-name" name="name" maxlength="80" required autofocus value="${esc(agent?.name)}" placeholder="Ex.: Assistente de projetos" />
          </div>
          <div class="field">
            <label for="f-model">Modelo de IA <span aria-hidden="true">*</span></label>
            <select id="f-model" name="modelId" required>
              ${isResubmit ? '' : '<option value="">Selecione um modelo</option>'}
              ${options}
            </select>
          </div>
        </div>
        <div class="field">
          <label for="f-desc">O que o agente faz <span aria-hidden="true">*</span></label>
          <input id="f-desc" name="description" maxlength="300" required value="${esc(agent?.description)}" placeholder="Resumo em uma frase" />
        </div>
        <div class="field">
          <div class="label-row">
            <label for="f-instr">Instruções (prompt) <span aria-hidden="true">*</span></label>
            <button type="button" class="link-btn" id="load-md">Carregar de um arquivo .md</button>
            <input type="file" id="md-file" accept=".md,.markdown,.txt,text/markdown,text/plain" hidden />
          </div>
          <textarea id="f-instr" name="instructions" rows="11" maxlength="20000" required placeholder="# Nome do agente&#10;&#10;Você é...&#10;&#10;- Regra 1&#10;- Regra 2">${esc(agent?.instructions)}</textarea>
        </div>
        <p class="hint">Ao enviar, um ticket é aberto e um revisor vai validar ou vetar o agente.</p>
      </form>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button>
             <button class="btn btn-primary" type="submit" form="agent-form" id="submit-agent">${isResubmit ? 'Reenviar para revisão' : 'Enviar para revisão'}</button>`,
  });

  const form = el.querySelector('#agent-form');
  const fileInput = el.querySelector('#md-file');
  const textarea = el.querySelector('#f-instr');

  el.querySelector('#load-md').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    if (file.size > 200_000) {
      toast('O arquivo é grande demais (máx. 200 KB).', 'danger');
      return;
    }
    textarea.value = await file.text();
    fileInput.value = '';
    toast(`Instruções carregadas de “${file.name}”.`);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = el.querySelector('#submit-agent');
    const input = Object.fromEntries(new FormData(form));
    input.modelId = Number(input.modelId) || null;

    setBusy(button, true);
    try {
      if (isResubmit) await api.resubmitAgent(agent.id, input);
      else await api.submitAgent(input);
      close();
      onSaved();
    } catch (error) {
      setBusy(button, false);
      if (Object.keys(error.fields).length) showFieldErrors(form, error.fields);
      else toast(error.message, 'danger');
    }
  });
}
