import { forbidden, unauthorized } from './errors.js';

export const SESSION_COOKIE = 'argus_sid';

function parseCookies(header = '') {
  const cookies = {};
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    try {
      cookies[key] = decodeURIComponent(value);
    } catch {
      cookies[key] = value;
    }
  }
  return cookies;
}

export function sessionCookie(token, maxAgeSeconds) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

export const clearedSessionCookie = `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

/** Carrega `req.user` a partir do cookie de sessão. */
export function sessionMiddleware(sessions) {
  return (req, _res, next) => {
    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    if (token) {
      const user = sessions.resolve(token);
      if (user) {
        req.user = user;
        req.sessionToken = token;
      }
    }
    next();
  };
}

export function requireAuth(req, _res, next) {
  next(req.user ? undefined : unauthorized());
}

export function requireRole(role) {
  return (req, _res, next) => {
    next(req.user?.role === role ? undefined : forbidden('Apenas revisores podem realizar esta ação.'));
  };
}
