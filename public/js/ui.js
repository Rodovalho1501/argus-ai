/** Utilitários de interface: escape, badges, datas, modais e toasts. */

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

export const icons = {
  logo: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 20.5 12 12 20.5 3.5 12z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8.6 15.4 12 12 15.4 8.6 12z" fill="currentColor"/></svg>`,
  grid: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z" fill="currentColor"/></svg>`,
  diamond: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5 13.5 8 8 13.5 2.5 8z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`,
  check: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  inbox: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 9.5 4 3h8l2 6.5V13H2z M2 9.5h3.5l1 1.5h3l1-1.5H14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
  logout: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4H3.5v8H6M9.5 5 12.5 8l-3 3M12.5 8H6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  external: `<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4 8 9 3M5 3h4v4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`,
};

// ---- Status ---------------------------------------------------------------

const AGENT_STATUS = {
  em_revisao: { label: 'Em revisão', tone: 'warn' },
  vetado: { label: 'Vetado', tone: 'danger' },
  liberado: { label: 'Liberado', tone: 'ok', check: true },
};

const TICKET_STATUS = {
  aberto: { label: 'Em revisão', tone: 'warn' },
  vetado: { label: 'Vetado', tone: 'danger' },
  validado: { label: 'Validado', tone: 'ok', check: true },
};

function pill({ label, tone, check }) {
  return `<span class="badge badge-${tone}">${check ? icons.check : ''}${esc(label)}</span>`;
}

export const agentBadge = (status) => pill(AGENT_STATUS[status] ?? { label: status, tone: 'neutral' });
export const ticketBadge = (status) => pill(TICKET_STATUS[status] ?? { label: status, tone: 'neutral' });

// ---- Datas ----------------------------------------------------------------

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Sao_Paulo',
});

export const formatDate = (iso) => (iso ? dateFormat.format(new Date(iso)) : '');

// ---- Blocos reutilizáveis -------------------------------------------------

export function modelCell(model) {
  return `<span class="model-name">${esc(model.name)}</span><span class="muted">${esc(model.provider)}</span>`;
}

/** Resumo da resposta da revisão de um ticket (tabela e modal). */
export function reviewSummary(ticket) {
  if (!ticket) return '<span class="muted">—</span>';
  if (ticket.status === 'aberto') {
    return `<span class="muted">Ticket #${ticket.id} aguardando revisão</span>`;
  }
  return `
    <div class="review">
      <div class="review-head"><strong>Ticket #${ticket.id}</strong>${ticketBadge(ticket.status)}</div>
      <p>${esc(ticket.justification)}</p>
      ${ticket.caveats ? `<p class="caveat">Ressalvas: ${esc(ticket.caveats)}</p>` : ''}
      <p class="meta">${esc(ticket.reviewer?.name)} · ${formatDate(ticket.reviewedAt)}</p>
      ${ticket.status === 'vetado' && !ticket.allowResubmit ? '<p class="meta">Sem nova revisão.</p>' : ''}
    </div>`;
}

export function emptyState(title, text) {
  return `<div class="empty"><div class="empty-icon">${icons.diamond}</div><p class="empty-title">${esc(title)}</p><p class="muted">${esc(text)}</p></div>`;
}

export const loadingRow = '<div class="loading"><span class="spinner"></span>Carregando…</div>';

export function errorBox(error) {
  return `<div class="alert alert-danger">${esc(error.message ?? error)}</div>`;
}

// ---- Modal ----------------------------------------------------------------

/**
 * Abre um modal. `title` e `content` são HTML já escapado.
 * Elementos com [data-close] fecham o modal.
 */
export function openModal({ title, content, footer = '', size = 'md', onClose }) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal modal-${size}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div class="modal-body">
        <h2 id="modal-title" class="modal-title">${title}</h2>
        ${content}
      </div>
      ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
    </div>`;

  const previousFocus = document.activeElement;
  const modal = overlay.querySelector('.modal');

  const onKey = (event) => {
    if (event.key === 'Escape' && overlay === document.querySelector('.modal-overlay:last-of-type')) close();
  };

  function close() {
    overlay.classList.add('closing');
    document.removeEventListener('keydown', onKey);
    setTimeout(() => {
      overlay.remove();
      if (!document.querySelector('.modal-overlay')) document.body.classList.remove('modal-open');
      previousFocus?.focus?.();
      onClose?.();
    }, 120);
  }

  document.addEventListener('keydown', onKey);
  overlay.addEventListener('mousedown', (event) => {
    if (event.target === overlay) close();
  });
  overlay.addEventListener('click', (event) => {
    if (event.target.closest('[data-close]')) close();
  });

  document.body.append(overlay);
  document.body.classList.add('modal-open');
  requestAnimationFrame(() => {
    const focusTarget = modal.querySelector('[autofocus]') ?? modal.querySelector('input, select, textarea, button');
    focusTarget?.focus();
  });

  return { el: modal, close };
}

/** Modal de confirmação simples; resolve `true` se confirmado. */
export function confirmDialog({ title, message, confirmLabel = 'Confirmar', danger = false }) {
  return new Promise((resolve) => {
    let confirmed = false;
    const { el, close } = openModal({
      title: esc(title),
      size: 'sm',
      content: `<p class="modal-text">${esc(message)}</p>`,
      footer: `<button class="btn btn-ghost" data-close>Cancelar</button>
               <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm>${esc(confirmLabel)}</button>`,
      onClose: () => resolve(confirmed),
    });
    el.querySelector('[data-confirm]').addEventListener('click', () => {
      confirmed = true;
      close();
    });
  });
}

// ---- Formulários ----------------------------------------------------------

/** Mostra mensagens de erro por campo (vindas da API) abaixo de cada input. */
export function showFieldErrors(form, fields = {}) {
  form.querySelectorAll('.field-error').forEach((el) => el.remove());
  form.querySelectorAll('.invalid').forEach((el) => el.classList.remove('invalid'));
  let first;
  for (const [name, message] of Object.entries(fields)) {
    const input = form.querySelector(`[name="${name}"]`);
    if (!input) continue;
    input.classList.add('invalid');
    input.setAttribute('aria-invalid', 'true');
    const hint = document.createElement('p');
    hint.className = 'field-error';
    hint.textContent = message;
    input.closest('.field').append(hint);
    first ??= input;
  }
  first?.focus();
}

export function setBusy(button, busy, busyLabel = 'Enviando…') {
  if (busy) {
    button.dataset.label = button.textContent;
    button.textContent = busyLabel;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.label ?? button.textContent;
    button.disabled = false;
  }
}

// ---- Toast ----------------------------------------------------------------

export function toast(message, tone = 'default') {
  const host = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast toast-${tone}`;
  el.setAttribute('role', 'status');
  el.textContent = message;
  host.append(el);
  setTimeout(() => {
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 250);
  }, 3800);
}
