import { api } from './api.js';
import { renderAgents } from './pages/agents.js';
import { renderCatalog } from './pages/catalog.js';
import { renderLogin } from './pages/login.js';
import { renderReviews } from './pages/reviews.js';
import { errorBox, esc, icons, loadingRow, toast } from './ui.js';

const root = document.getElementById('root');

const ROUTES = {
  agentes: { title: 'Agentes', icon: icons.grid, render: renderAgents },
  revisoes: { title: 'Revisões', icon: icons.inbox, render: renderReviews, role: 'revisor' },
  modelos: { title: 'Sites e modelos', icon: icons.diamond, render: renderCatalog },
};

const ROLE_LABEL = { usuario: 'Usuário', revisor: 'Revisor' };

const state = { user: null, shellFor: null, renderId: 0 };

function routeKey() {
  const key = location.hash.replace(/^#\/?/, '').split(/[?/]/)[0];
  const route = ROUTES[key];
  if (!route || (route.role && route.role !== state.user.role)) return 'agentes';
  return key;
}

function renderShell() {
  const { user } = state;
  const role = ROLE_LABEL[user.role];
  const nav = Object.entries(ROUTES)
    .filter(([, r]) => !r.role || r.role === user.role)
    .map(
      ([key, r]) => `
        <a class="nav-link" href="#/${key}" data-route="${key}">
          <span class="nav-icon">${r.icon}</span>${esc(r.title)}
          ${key === 'revisoes' ? '<span class="nav-count" id="pending-count" hidden></span>' : ''}
        </a>`,
    )
    .join('');

  root.className = '';
  root.innerHTML = `
    <div class="shell">
      <aside class="sidebar">
        <a class="brand" href="#/agentes" aria-label="ARGUS AI — início">
          <span class="brand-mark">${icons.logo}</span>
          <span class="brand-name">argus</span><span class="brand-ai">AI</span>
        </a>

        <div class="env-card">
          <span class="env-avatar">${role[0]}</span>
          <div><strong>Ambiente de governança</strong><small>${role}</small></div>
        </div>

        <p class="nav-label">Governança de IA</p>
        <nav class="nav">${nav}</nav>

        <div class="sidebar-foot">
          <div class="profile">
            <span class="avatar">${esc(user.initials)}</span>
            <div class="profile-text"><strong>${esc(user.name)}</strong><small title="${esc(user.email)}">${esc(user.email)}</small></div>
          </div>
          <button class="logout" id="logout">${icons.logout}Sair do ambiente</button>
        </div>
      </aside>

      <div class="main">
        <header class="topbar">
          <nav class="breadcrumb" aria-label="Você está em">
            <span>Workspace</span><span class="sep">/</span><span id="crumb" aria-current="page"></span>
          </nav>
          <div class="topbar-right">
            <span class="role-pill">${role}</span>
            <span class="avatar avatar-top" title="${esc(user.name)}">${esc(user.initials)}</span>
          </div>
        </header>
        <main class="content" id="page" tabindex="-1"></main>
        <footer class="footer">
          <span>ARGUS · Governança de agentes de inteligência artificial</span>
          <span>Projeto acadêmico · Engenharia de Software</span>
        </footer>
      </div>
    </div>`;

  root.querySelector('#logout').addEventListener('click', async () => {
    await api.logout().catch(() => {});
    state.user = null;
    history.replaceState(null, '', location.pathname + location.search);
    render();
  });

  state.shellFor = user.id;
}

/** Atualiza o contador de tickets pendentes no menu (apenas revisores). */
async function refreshPending() {
  if (state.user?.role !== 'revisor') return;
  try {
    const queue = await api.queue();
    const count = queue.filter((t) => t.submittedBy.id !== state.user.id).length;
    const badge = document.getElementById('pending-count');
    if (!badge) return;
    badge.textContent = count;
    badge.hidden = count === 0;
  } catch {
    /* o contador é apenas informativo */
  }
}

/** Navega para `hash` renderizando uma única vez (o evento hashchange já chama render). */
function goTo(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

async function render() {
  const renderId = ++state.renderId;

  if (!state.user) {
    state.shellFor = null;
    renderLogin(root, {
      onLogin(user) {
        state.user = user;
        goTo('#/agentes');
      },
    });
    return;
  }

  if (state.shellFor !== state.user.id) renderShell();

  const key = routeKey();
  const route = ROUTES[key];
  document.title = `${route.title} · ARGUS`;
  root.querySelector('#crumb').textContent = route.title;
  root.querySelectorAll('.nav-link').forEach((link) => {
    const active = link.dataset.route === key;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  const page = root.querySelector('#page');
  page.innerHTML = loadingRow;
  try {
    await route.render(page, { user: state.user, refreshPending, isCurrent: () => renderId === state.renderId });
  } catch (error) {
    if (renderId === state.renderId) page.innerHTML = errorBox(error);
  }
  refreshPending();
}

window.addEventListener('hashchange', render);
window.addEventListener('argus:unauthorized', () => {
  if (!state.user) return;
  state.user = null;
  document.querySelectorAll('.modal-overlay').forEach((el) => el.remove());
  document.body.classList.remove('modal-open');
  toast('Sua sessão expirou. Entre novamente.');
  render();
});

(async function boot() {
  try {
    state.user = await api.me();
  } catch {
    state.user = null;
  }
  render();
})();
