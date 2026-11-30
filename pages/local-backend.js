// Backend da versão online (GitHub Pages).
// Roda as MESMAS regras de negócio do servidor (src/services + src/api.js) dentro do navegador,
// usando SQLite compilado para WebAssembly (sql.js). Os dados ficam salvos no navegador de quem acessa.

import { authorize, createApi, matchRoute, parseParams } from '../core/api.js';
import { AppError, badRequest, notFound } from '../core/errors.js';
import { SCHEMA } from '../core/schema.js';
import { seedIfEmpty } from '../core/seed.js';
import { createServices } from '../core/services/index.js';
import { parseId } from '../core/validation.js';

const DB_KEY = 'argus-demo-db-v1';
const USER_KEY = 'argus-demo-user';

const storage = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* navegação privada ou armazenamento cheio: a demonstração segue só na memória */
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignora */
    }
  },
};

/** Adapta o sql.js para a mesma API do node:sqlite usada pelos serviços (exec / prepare().run|get|all). */
function adapt(sqlDb) {
  const query = (sql, params, single) => {
    const stmt = sqlDb.prepare(sql);
    try {
      stmt.bind(params);
      if (single) return stmt.step() ? stmt.getAsObject() : undefined;
      const rows = [];
      while (stmt.step()) rows.push(stmt.getAsObject());
      return rows;
    } finally {
      stmt.free();
    }
  };

  return {
    exec: (sql) => sqlDb.exec(sql),
    prepare: (sql) => ({
      run(...params) {
        sqlDb.run(sql, params);
        const changes = sqlDb.getRowsModified();
        const [{ values }] = sqlDb.exec('SELECT last_insert_rowid()');
        return { changes, lastInsertRowid: values[0][0] };
      },
      get: (...params) => query(sql, params, true),
      all: (...params) => query(sql, params, false),
    }),
  };
}

const toBase64 = (bytes) => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};

const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export async function createLocalBackend() {
  const SQL = await window.initSqlJs({ locateFile: (file) => `vendor/${file}` });

  let sqlDb;
  let services;
  let routes;

  function open(fresh) {
    const saved = fresh ? null : storage.get(DB_KEY);
    try {
      sqlDb = saved ? new SQL.Database(fromBase64(saved)) : new SQL.Database();
    } catch {
      sqlDb = new SQL.Database();
    }
    sqlDb.exec('PRAGMA foreign_keys = ON;');
    sqlDb.exec(SCHEMA);
    const db = adapt(sqlDb);
    if (seedIfEmpty(db)) persist();
    services = createServices(db);
    routes = createApi(services);
  }

  function persist() {
    storage.set(DB_KEY, toBase64(sqlDb.export()));
    sqlDb.exec('PRAGMA foreign_keys = ON;'); // export() reinicia as pragmas da conexão
  }

  function currentUser() {
    const id = parseId(storage.get(USER_KEY));
    if (!id) return null;
    try {
      return services.users.get(id);
    } catch {
      return null;
    }
  }

  open(false);

  const clone = (value) => (value === undefined || value === null ? value : JSON.parse(JSON.stringify(value)));

  return {
    /** Mesmo contrato do fetch para /api: devolve { status, data }. */
    async handle(method, path, body) {
      try {
        const url = new URL(path, 'http://argus.local');
        const pathname = url.pathname;

        if (pathname === '/session' && method === 'POST') {
          const userId = parseId(body?.userId);
          if (!userId) throw badRequest('Escolha um perfil para entrar.');
          const user = services.users.get(userId);
          storage.set(USER_KEY, String(user.id));
          return { status: 201, data: user };
        }
        if (pathname === '/session' && method === 'DELETE') {
          storage.remove(USER_KEY);
          return { status: 204, data: null };
        }
        if (pathname === '/demo/reset' && method === 'POST') {
          storage.remove(DB_KEY);
          storage.remove(USER_KEY);
          sqlDb.close();
          open(true);
          return { status: 204, data: null };
        }

        const match = matchRoute(routes, method, pathname);
        if (!match) throw notFound('Rota não encontrada.');
        const user = currentUser();
        authorize(match.route, user);

        const result = match.route.handler({
          user,
          body: clone(body),
          query: Object.fromEntries(url.searchParams),
          params: parseParams(match.params),
        });
        if (method !== 'GET') persist();
        return { status: result.status, data: clone(result.data) };
      } catch (error) {
        if (error instanceof AppError) {
          return { status: error.status, data: { error: error.message, ...(error.fields ? { fields: error.fields } : {}) } };
        }
        console.error(error);
        return { status: 500, data: { error: 'Erro interno na demonstração.' } };
      }
    },
  };
}
