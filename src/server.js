import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDatabase } from './db.js';
import { seedIfEmpty } from './seed.js';

const dbPath = process.env.ARGUS_DB ?? fileURLToPath(new URL('../data/argus.db', import.meta.url));
const port = Number(process.env.PORT ?? 3000);

const db = openDatabase(dbPath);
if (seedIfEmpty(db)) console.log('Banco criado com dados de demonstração.');

createApp(db).listen(port, () => {
  console.log(`ARGUS rodando em http://localhost:${port}`);
});
