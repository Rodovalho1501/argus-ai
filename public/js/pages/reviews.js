import { api } from '../api.js';
import {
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

let activeTab = 'queue';

export async function renderReviews(page, ctx) {
  page.innerHTML = `
    <div class="page-head">
      <div>
        <p class="eyebrow">Governança</p>
        <h1>Revisões</h1>
        <p class="lead">Valide ou vete os agentes enviados. Agentes validados ficam liberados para todos.</p>
      </div>
    </div>
    <section class="card">
      <div class="tabs" role="tablist" aria-label="Tickets">
        <button class="tab" role="tab" data-tab="queue">Pendentes</button>
        <button class="tab" role="tab" data-tab="decided">Concluídas</button>
      </div>
      <div id="tickets-list" role="tabpanel"></div>
    </section>`;

  const list = page.querySelector('#tickets-list');
  let tickets = [];

  async function load() {
    page.querySelectorAll('.tab').forEach((tab) => {
      const selected = tab.dataset.tab === activeTab;
      tab.classList.toggle('active', selected);
      tab.setAttribute('aria-selected', String(selected));
    });
    list.innerHTML = loadingRow;
    try {
      tickets = activeTab === 'queue' ? await api.queue() : await api.decided();
      if (!ctx.isCurrent()) return;
      list.innerHTML = activeTab === 'queue' ? queueTable(tickets, ctx.user) : decidedTable(tickets);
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

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-review]');
    if (!button) return;
    const ticket = tickets.find((t) => t.id === Number(button.dataset.review));
    if (ticket) {
      openReviewForm(ticket, () => {
        load();
        ctx.refreshPending();
      });
    }
  });

  await load();
}

function queueTable(tickets, user) {
  if (!tickets.length) return emptyState('Nenhum ticket pendente', 'Tudo revisado por aqui. Novos envios aparecem nesta fila.');
  return `
    <table class="table">
      <thead><tr><th>Ticket</th><th>Agente</th><th>Modelo</th><th>Enviado por</th><th class="col-actions">Ações</th></tr></thead>
      <tbody>
        ${tickets
          .map((t) => {
            const own = t.submittedBy.id === user.id;
            return `
            <tr>
              <td data-label="Ticket" class="col-ticket"><strong>#${t.id}</strong><span class="muted">${formatDate(t.createdAt)}</span>
                ${t.previous ? '<span class="tag">Reenvio</span>' : ''}</td>
              <td data-label="Agente" class="col-agent"><strong class="agent-name">${esc(t.agentName)}</strong><span class="muted">${esc(t.description)}</span></td>
              <td data-label="Modelo" class="col-model">${modelCell(t.model)}</td>
              <td data-label="Enviado por" class="col-owner">${esc(t.submittedBy.name)}</td>
              <td data-label="Ações" class="col-actions"><div class="actions">
                ${own ? '<span class="muted small">Enviado por você</span>' : `<button class="btn btn-primary btn-sm" data-review="${t.id}">Revisar</button>`}
              </div></td>
            </tr>`;
          })
          .join('')}
      </tbody>
    </table>`;
}

function decidedTable(tickets) {
  if (!tickets.length) return emptyState('Nenhuma revisão concluída', 'As decisões tomadas pelos revisores aparecem aqui.');
  return `
    <table class="table">
      <thead><tr><th>Ticket</th><th>Agente</th><th>Enviado por</th><th>Decisão</th></tr></thead>
      <tbody>
        ${tickets
          .map(
            (t) => `
            <tr>
              <td data-label="Ticket" class="col-ticket"><strong>#${t.id}</strong></td>
              <td data-label="Agente" class="col-agent"><strong class="agent-name">${esc(t.agentName)}</strong><span class="muted">${esc(t.model.name)} · ${esc(t.model.provider)}</span></td>
              <td data-label="Enviado por" class="col-owner">${esc(t.submittedBy.name)}</td>
              <td data-label="Decisão" class="col-review">${reviewSummary(t)}</td>
            </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;
}

function openReviewForm(ticket, onDone) {
  const previous = ticket.previous
    ? `<div class="ticket-box ticket-box-muted"><p class="box-label">Revisão anterior</p>${reviewSummary(ticket.previous)}</div>`
    : '';

  const { el, close } = openModal({
    title: `Revisar ticket #${ticket.id}`,
    size: 'lg',
    content: `
      <div class="modal-status">${ticketBadge('aberto')}<span class="muted small">Enviado em ${formatDate(ticket.createdAt)}</span></div>
      <dl class="details">
        <div><dt>Agente</dt><dd><strong>${esc(ticket.agentName)}</strong></dd></div>
        <div><dt>Enviado por</dt><dd>${esc(ticket.submittedBy.name)}</dd></div>
        <div><dt>Modelo</dt><dd>${esc(ticket.model.name)} · ${esc(ticket.model.provider)}</dd></div>
        <div><dt>Descrição</dt><dd>${esc(ticket.description)}</dd></div>
        <div class="span-2"><dt>Instruções</dt><dd><pre class="code">${esc(ticket.instructions)}</pre></dd></div>
      </dl>
      ${previous}
      <form id="review-form" class="form review-form" novalidate>
        <fieldset class="field decision">
          <legend>Decisão <span aria-hidden="true">*</span></legend>
          <div class="segmented">
            <label class="seg seg-ok"><input type="radio" name="decision" value="validar" />Validar e liberar</label>
            <label class="seg seg-danger"><input type="radio" name="decision" value="vetar" />Vetar</label>
          </div>
        </fieldset>
        <div class="field">
          <label for="r-just">Justificativa <span aria-hidden="true">*</span></label>
          <textarea id="r-just" name="justification" rows="3" maxlength="500" placeholder="Explique o motivo da decisão para quem enviou o agente."></textarea>
        </div>
        <div class="field">
          <label for="r-cav">Ressalvas <span class="muted">(opcional)</span></label>
          <textarea id="r-cav" name="caveats" rows="2" maxlength="500" placeholder="Cuidados de uso ou orientações para o ajuste."></textarea>
        </div>
        <label class="checkbox" id="resubmit-option" hidden>
          <input type="checkbox" name="allowResubmit" checked />
          Permitir que o autor edite e reenvie o agente
        </label>
      </form>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button>
             <button class="btn btn-primary" type="submit" form="review-form" id="submit-review" disabled>Confirmar decisão</button>`,
  });

  const form = el.querySelector('#review-form');
  const submit = el.querySelector('#submit-review');
  const resubmitOption = el.querySelector('#resubmit-option');

  form.addEventListener('change', () => {
    const decision = form.elements.decision.value;
    resubmitOption.hidden = decision !== 'vetar';
    submit.disabled = !decision;
    submit.className = `btn ${decision === 'vetar' ? 'btn-danger' : 'btn-primary'}`;
    submit.textContent = decision === 'vetar' ? 'Vetar agente' : decision === 'validar' ? 'Validar agente' : 'Confirmar decisão';
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = {
      decision: form.elements.decision.value,
      justification: form.elements.justification.value,
      caveats: form.elements.caveats.value,
      allowResubmit: form.elements.allowResubmit.checked,
    };
    setBusy(submit, true, 'Salvando…');
    try {
      const result = await api.decide(ticket.id, input);
      close();
      toast(
        result.status === 'validado'
          ? `“${ticket.agentName}” validado e liberado para todos.`
          : `“${ticket.agentName}” vetado. O autor foi informado no ticket #${ticket.id}.`,
      );
      onDone();
    } catch (error) {
      setBusy(submit, false);
      if (Object.keys(error.fields).length) showFieldErrors(form, error.fields);
      else toast(error.message, 'danger');
    }
  });
}
