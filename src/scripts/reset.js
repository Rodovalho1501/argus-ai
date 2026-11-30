// Apaga o banco local e recria com os dados de demonstração.
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openDatabase } from '../db.js';
import { seedIfEmpty } from '../seed.js';

const dbPath = process.env.ARGUS_DB ?? fileURLToPath(new URL('../../data/argus.db', import.meta.url));

for (const suffix of ['', '-wal', '-shm']) rmSync(dbPath + suffix, { force: true });

const db = openDatabase(dbPath);
seedIfEmpty(db);
db.close();
console.log(`Banco recriado em ${dbPath}`);
