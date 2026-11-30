import { api, isDemo } from '../api.js';
import { confirmDialog, errorBox, esc, icons, toast } from '../ui.js';

const ROLE = {
  usuario: { label: 'Usuário', text: 'Envia agentes para revisão e usa os agentes liberados.' },
  revisor: { label: 'Revisor', text: 'Valida ou veta agentes e mantém o catálogo de modelos.' },
};

export async function renderLogin(root, { onLogin }) {
  document.title = 'Entrar · ARGUS';
  root.className = '';
  root.innerHTML = `
    <div class="login">
      <section class="login-card">
        <div class="brand brand-lg">
          <span class="brand-mark">${icons.logo}</span>
          <span class="brand-name">argus</span><span class="brand-ai">AI</span>
        </div>
        <p class="eyebrow">Ambiente de governança</p>
        <h1>Entrar no ambiente</h1>
        <p class="lead">Escolha um perfil de demonstração para continuar.</p>
        <div id="login-users">${'<div class="loading"><span class="spinner"></span>Carregando perfis…</div>'}</div>
        ${
          isDemo
            ? `<div class="demo-note">
                 <p><strong>Versão de demonstração online.</strong> Tudo o que você fizer fica salvo apenas neste navegador.</p>
                 <button class="link-btn" id="reset-demo">Restaurar dados de demonstração</button>
               </div>`
            : ''
        }
      </section>
      <p class="login-foot">ARGUS · Governança de agentes de inteligência artificial</p>
    </div>`;

  const list = root.querySelector('#login-users');

  root.querySelector('#reset-demo')?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Restaurar dados de demonstração',
      message: 'Apaga os agentes, revisões e modelos criados neste navegador e volta aos dados iniciais.',
      confirmLabel: 'Restaurar',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.resetDemo();
      toast('Dados de demonstração restaurados.');
    } catch (error) {
      toast(error.message, 'danger');
    }
  });

  try {
    const users = await api.users();
    list.innerHTML = ['usuario', 'revisor']
      .map((role) => {
        const group = users.filter((u) => u.role === role);
        if (!group.length) return '';
        return `
          <div class="login-group">
            <div class="login-group-head"><strong>${ROLE[role].label}</strong><span class="muted">${ROLE[role].text}</span></div>
            ${group
              .map(
                (u) => `
                  <button class="login-user" data-id="${u.id}">
                    <span class="avatar">${esc(u.initials)}</span>
                    <span class="login-user-text"><strong>${esc(u.name)}</strong><small>${esc(u.email)}</small></span>
                    <span class="login-arrow" aria-hidden="true">→</span>
                  </button>`,
              )
              .join('')}
          </div>`;
      })
      .join('');
  } catch (error) {
    list.innerHTML = errorBox(error);
    return;
  }

  list.addEventListener('click', async (event) => {
    const button = event.target.closest('.login-user');
    if (!button) return;
    list.querySelectorAll('button').forEach((b) => (b.disabled = true));
    button.classList.add('busy');
    try {
      onLogin(await api.login(Number(button.dataset.id)));
    } catch (error) {
      list.insertAdjacentHTML('afterbegin', errorBox(error));
      list.querySelectorAll('button').forEach((b) => (b.disabled = false));
      button.classList.remove('busy');
    }
  });
}
