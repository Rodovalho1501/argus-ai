import express from 'express';
import { fileURLToPath } from 'node:url';
import { sessionMiddleware } from './auth.js';
import { apiRouter } from './routes.js';
import { createServices } from './services/index.js';
import { createSessionService } from './sessions.js';

const publicDir = fileURLToPath(new URL('../public', import.meta.url));

export function createApp(db) {
  const services = createServices(db);
  const sessions = createSessionService(db);
  const app = express();

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });
  app.use(express.json({ limit: '256kb' }));
  app.use(sessionMiddleware(sessions));
  app.use('/api', apiRouter(services, sessions));
  app.use(express.static(publicDir, { extensions: ['html'] }));

  // eslint-disable-next-line no-unused-vars
  app.use((error, _req, res, _next) => {
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Conteúdo grande demais.' });

    const status = Number.isInteger(error.status) && error.status < 500 ? error.status : 500;
    if (status === 500) console.error(error);
    res.status(status).json({
      error: status === 500 ? 'Erro interno do servidor.' : error.message,
      ...(error.fields ? { fields: error.fields } : {}),
    });
  });

  return app;
}
