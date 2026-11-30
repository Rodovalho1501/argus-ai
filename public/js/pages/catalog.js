import { api } from '../api.js';
import { confirmDialog, emptyState, errorBox, esc, icons, loadingRow, setBusy, showFieldErrors, toast } from '../ui.js';

export async function renderCatalog(page, ctx) {
  const isReviewer = ctx.user.role === 'revisor';

  page.innerHTML = `
    <div class="page-head">
      <div>
        <p class="eyebrow">Catálogo</p>
        <h1>Sites e modelos</h1>
        <p class="lead">Modelos de IA que podem ser usados nos agentes, com o site onde cada um é usado.</p>
      </div>
    </div>
    ${
      isReviewer
        ? `<section class="card card-form">
             <h2 class="card-title">Cadastrar modelo</h2>
             <form id="model-form" class="form form-inline" novalidate>
               <div class="field"><label for="m-provider">Site</label><input id="m-provider" name="provider" maxlength="60" placeholder="Ex.: Anthropic" /></div>
               <div class="field"><label for="m-name">Modelo</label><input id="m-name" name="name" maxlength="80" placeholder="Ex.: Claude Sonnet 5.5" /></div>
               <div class="field field-wide"><label for="m-url">Endereço</label><input id="m-url" name="url" type="url" maxlength="200" placeholder="https://" /></div>
               <button class="btn btn-primary" type="submit" id="add-model">Cadastrar</button>
             </form>
           </section>`
        : '<div class="notice">Somente revisores cadastram sites e modelos. Escolha um destes ao enviar um agente.</div>'
    }
    <section class="card">
      <h2 class="card-title">Modelos cadastrados</h2>
      <div id="models-list"></div>
    </section>`;

  const list = page.querySelector('#models-list');
  let models = [];

  async function load() {
    list.innerHTML = loadingRow;
    try {
      models = await api.models();
      if (!ctx.isCurrent()) return;
      list.innerHTML = table(models, isReviewer);
    } catch (error) {
      list.innerHTML = errorBox(error);
    }
  }

  if (isReviewer) {
    const form = page.querySelector('#model-form');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = form.querySelector('#add-model');
      setBusy(button, true, 'Salvando…');
      try {
        const model = await api.createModel(Object.fromEntries(new FormData(form)));
        form.reset();
        showFieldErrors(form, {});
        toast(`${model.name} (${model.provider}) cadastrado.`);
        await load();
      } catch (error) {
        if (Object.keys(error.fields).length) showFieldErrors(form, error.fields);
        else toast(error.message, 'danger');
      } finally {
        setBusy(button, false);
      }
    });

    list.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-remove]');
      if (!button) return;
      const model = models.find((m) => m.id === Number(button.dataset.remove));
      const ok = await confirmDialog({
        title: 'Remover modelo',
        message: `Remover ${model.name} (${model.provider}) do catálogo? Ele deixa de aparecer no envio de agentes.`,
        confirmLabel: 'Remover',
        danger: true,
      });
      if (!ok) return;
      try {
        await api.removeModel(model.id);
        toast('Modelo removido do catálogo.');
        await load();
      } catch (error) {
        toast(error.message, 'danger');
      }
    });
  }

  await load();
}

function table(models, isReviewer) {
  if (!models.length) return emptyState('Nenhum modelo cadastrado', 'Revisores cadastram aqui os modelos permitidos.');
  return `
    <table class="table">
      <thead><tr>
        <th>Site</th><th>Modelo</th><th>Endereço</th>
        ${isReviewer ? '<th>Agentes</th><th class="col-actions">Ações</th>' : ''}
      </tr></thead>
      <tbody>
        ${models
          .map(
            (m) => `
          <tr>
            <td data-label="Site"><strong>${esc(m.provider)}</strong></td>
            <td data-label="Modelo">${esc(m.name)}</td>
            <td data-label="Endereço"><a class="ext-link" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${esc(m.url)}${icons.external}</a></td>
            ${
              isReviewer
                ? `<td data-label="Agentes">${m.agentCount}</td>
                   <td data-label="Ações" class="col-actions"><div class="actions">${
                     m.agentCount
                       ? '<span class="muted small" title="Modelos usados por agentes não podem ser removidos">Em uso</span>'
                       : `<button class="link-btn link-danger" data-remove="${m.id}">Remover</button>`
                   }</div></td>`
                : ''
            }
          </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;
}
