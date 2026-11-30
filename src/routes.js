import { Router } from 'express';
import { createApi, authorize, parseParams } from './api.js';
import { clearedSessionCookie, sessionCookie } from './auth.js';
import { badRequest, notFound } from './errors.js';
import { parseId } from './validation.js';

/** Monta a tabela de rotas (src/api.js) no Express, com sessão por cookie. */
export function apiRouter(services, sessions) {
  const router = Router();

  // ---- Sessão (perfis de demonstração) ----------------------------------
  router.post('/session', (req, res) => {
    const userId = parseId(req.body?.userId);
    if (!userId) throw badRequest('Escolha um perfil para entrar.');
    const user = services.users.get(userId);
    const token = sessions.create(user.id);
    res.setHeader('Set-Cookie', sessionCookie(token, sessions.maxAgeSeconds));
    res.status(201).json(user);
  });

  router.delete('/session', (req, res) => {
    if (req.sessionToken) sessions.destroy(req.sessionToken);
    res.setHeader('Set-Cookie', clearedSessionCookie);
    res.status(204).end();
  });

  // ---- Rotas da aplicação -----------------------------------------------
  for (const route of createApi(services)) {
    router[route.method.toLowerCase()](route.path, (req, res) => {
      authorize(route, req.user);
      const { status, data } = route.handler({
        user: req.user,
        body: req.body,
        query: req.query,
        params: parseParams(req.params),
      });
      if (status === 204) res.status(204).end();
      else res.status(status).json(data);
    });
  }

  router.use((req, _res, next) => next(req.user ? notFound('Rota não encontrada.') : notFound()));
  return router;
}
