import { Router } from 'express';
import { clearedSessionCookie, requireAuth, requireRole, sessionCookie } from './auth.js';
import { badRequest, notFound } from './errors.js';
import { parseId } from './validation.js';

const idParam = (req) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound();
  return id;
};

export function apiRouter(services) {
  const { users, sessions, catalog, agents, reviews } = services;
  const router = Router();

  // ---- Sessão (perfis de demonstração) ----------------------------------
  router.get('/users', (_req, res) => res.json(users.list()));

  router.post('/session', (req, res) => {
    const userId = parseId(req.body?.userId);
    if (!userId) throw badRequest('Escolha um perfil para entrar.');
    const user = users.get(userId);
    const token = sessions.create(user.id);
    res.setHeader('Set-Cookie', sessionCookie(token, sessions.maxAgeSeconds));
    res.status(201).json(user);
  });

  router.delete('/session', (req, res) => {
    if (req.sessionToken) sessions.destroy(req.sessionToken);
    res.setHeader('Set-Cookie', clearedSessionCookie);
    res.status(204).end();
  });

  router.use(requireAuth);

  router.get('/me', (req, res) => res.json(req.user));

  // ---- Sites e modelos --------------------------------------------------
  router.get('/models', (_req, res) => res.json(catalog.list()));

  router.post('/models', requireRole('revisor'), (req, res) => {
    res.status(201).json(catalog.create(req.user, req.body));
  });

  router.delete('/models/:id', requireRole('revisor'), (req, res) => {
    catalog.remove(idParam(req));
    res.status(204).end();
  });

  // ---- Agentes ----------------------------------------------------------
  router.get('/agents', (req, res) => {
    res.json(req.query.scope === 'released' ? agents.listReleased() : agents.listMine(req.user));
  });

  router.get('/agents/:id', (req, res) => res.json(agents.getVisible(req.user, idParam(req))));

  router.post('/agents', (req, res) => {
    res.status(201).json(agents.submit(req.user, req.body));
  });

  router.put('/agents/:id', (req, res) => {
    res.json(agents.resubmit(req.user, idParam(req), req.body));
  });

  // ---- Revisões (tickets) -----------------------------------------------
  router.get('/tickets', requireRole('revisor'), (req, res) => {
    res.json(req.query.status === 'decided' ? reviews.listDecided() : reviews.listQueue());
  });

  router.post('/tickets/:id/decision', requireRole('revisor'), (req, res) => {
    res.json(reviews.decide(req.user, idParam(req), req.body));
  });

  router.use((_req, _res, next) => next(notFound('Rota não encontrada.')));
  return router;
}
