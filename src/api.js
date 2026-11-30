// Tabela de rotas da API, independente de transporte.
// É usada pelo servidor Express (src/routes.js) e pela demonstração no navegador (pages/local-backend.js),
// garantindo que as duas versões sigam exatamente as mesmas regras.

import { forbidden, notFound, unauthorized } from './errors.js';
import { parseId } from './validation.js';

const ok = (data) => ({ status: 200, data });
const created = (data) => ({ status: 201, data });
const noContent = () => ({ status: 204, data: null });

export function createApi({ users, catalog, agents, reviews }) {
  return [
    { method: 'GET', path: '/users', public: true, handler: () => ok(users.list()) },
    { method: 'GET', path: '/me', handler: ({ user }) => ok(user) },

    // Sites e modelos
    { method: 'GET', path: '/models', handler: () => ok(catalog.list()) },
    { method: 'POST', path: '/models', role: 'revisor', handler: ({ user, body }) => created(catalog.create(user, body)) },
    {
      method: 'DELETE',
      path: '/models/:id',
      role: 'revisor',
      handler: ({ params }) => {
        catalog.remove(params.id);
        return noContent();
      },
    },

    // Agentes
    {
      method: 'GET',
      path: '/agents',
      handler: ({ user, query }) => ok(query.scope === 'released' ? agents.listReleased() : agents.listMine(user)),
    },
    { method: 'GET', path: '/agents/:id', handler: ({ user, params }) => ok(agents.getVisible(user, params.id)) },
    { method: 'POST', path: '/agents', handler: ({ user, body }) => created(agents.submit(user, body)) },
    { method: 'PUT', path: '/agents/:id', handler: ({ user, params, body }) => ok(agents.resubmit(user, params.id, body)) },

    // Revisões
    {
      method: 'GET',
      path: '/tickets',
      role: 'revisor',
      handler: ({ query }) => ok(query.status === 'decided' ? reviews.listDecided() : reviews.listQueue()),
    },
    {
      method: 'POST',
      path: '/tickets/:id/decision',
      role: 'revisor',
      handler: ({ user, params, body }) => ok(reviews.decide(user, params.id, body)),
    },
  ];
}

/** Converte parâmetros de rota numéricos (`:id`); lança 404 se inválidos. */
export function parseParams(raw) {
  const params = {};
  for (const [key, value] of Object.entries(raw)) {
    const id = parseId(value);
    if (!id) throw notFound();
    params[key] = id;
  }
  return params;
}

/** Verifica sessão e papel exigidos pela rota. */
export function authorize(route, user) {
  if (route.public) return;
  if (!user) throw unauthorized();
  if (route.role && user.role !== route.role) throw forbidden('Apenas revisores podem realizar esta ação.');
}

/** Encontra a rota para `method` + `pathname` (ex.: "/agents/3"). */
export function matchRoute(routes, method, pathname) {
  const parts = pathname.split('/').filter(Boolean);
  for (const route of routes) {
    if (route.method !== method) continue;
    const pattern = route.path.split('/').filter(Boolean);
    if (pattern.length !== parts.length) continue;
    const params = {};
    const matches = pattern.every((segment, i) => {
      if (segment.startsWith(':')) {
        params[segment.slice(1)] = decodeURIComponent(parts[i]);
        return true;
      }
      return segment === parts[i];
    });
    if (matches) return { route, params };
  }
  return null;
}
