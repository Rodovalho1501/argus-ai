/** Cliente da API REST do ARGUS. */

export class ApiError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields ?? {};
  }
}

/**
 * Versão online (GitHub Pages): não há servidor, então as mesmas regras de negócio
 * rodam no navegador (js/local-backend.js, gerado por `npm run build:pages`).
 */
export const isDemo = document.documentElement.dataset.mode === 'demo';

let localBackend;

async function send(method, path, body) {
  if (isDemo) {
    localBackend ??= import('./local-backend.js').then((m) => m.createLocalBackend());
    try {
      return await (await localBackend).handle(method, path, body);
    } catch {
      localBackend = undefined;
      throw new ApiError(0, 'Não foi possível iniciar a demonstração neste navegador. Recarregue a página.');
    }
  }

  let response;
  try {
    response = await fetch(`api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Não foi possível falar com o servidor. Verifique sua conexão.');
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  return { status: response.status, data };
}

async function request(method, path, body) {
  const { status, data } = await send(method, path, body);
  if (status >= 400) {
    if (status === 401 && path !== '/me') window.dispatchEvent(new CustomEvent('argus:unauthorized'));
    throw new ApiError(status, data?.error ?? 'Algo deu errado. Tente novamente.', data?.fields);
  }
  return data;
}

export const api = {
  users: () => request('GET', '/users'),
  login: (userId) => request('POST', '/session', { userId }),
  logout: () => request('DELETE', '/session'),
  me: () => request('GET', '/me'),

  models: () => request('GET', '/models'),
  createModel: (input) => request('POST', '/models', input),
  removeModel: (id) => request('DELETE', `/models/${id}`),

  myAgents: () => request('GET', '/agents'),
  releasedAgents: () => request('GET', '/agents?scope=released'),
  agent: (id) => request('GET', `/agents/${id}`),
  submitAgent: (input) => request('POST', '/agents', input),
  resubmitAgent: (id, input) => request('PUT', `/agents/${id}`, input),

  queue: () => request('GET', '/tickets'),
  decided: () => request('GET', '/tickets?status=decided'),
  decide: (ticketId, input) => request('POST', `/tickets/${ticketId}/decision`, input),

  /** Só na versão online: apaga os dados deste navegador e recria a demonstração. */
  resetDemo: () => request('POST', '/demo/reset'),
};
