/** Cliente da API REST do ARGUS. */

export class ApiError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields ?? {};
  }
}

async function request(method, path, body) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Não foi possível falar com o servidor. Verifique sua conexão.');
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && path !== '/me') window.dispatchEvent(new CustomEvent('argus:unauthorized'));
    throw new ApiError(response.status, data?.error ?? 'Algo deu errado. Tente novamente.', data?.fields);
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
};
