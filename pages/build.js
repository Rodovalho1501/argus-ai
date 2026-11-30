// Gera a versão estática (GitHub Pages) em ./dist — ou na pasta passada como argumento.
// Uso: npm run build:pages [-- pasta-de-saida]
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(process.argv[2] ?? join(root, 'dist'));
const require = createRequire(import.meta.url);
const sqlJsDir = dirname(require.resolve('sql.js/dist/sql-wasm.js'));

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// 1. Interface (mesmos arquivos do servidor)
cpSync(join(root, 'public'), out, { recursive: true });

// 2. Regras de negócio compartilhadas (sem dependências do Node)
const core = join(out, 'core');
for (const file of ['api.js', 'errors.js', 'validation.js', 'db-utils.js', 'schema.js', 'seed.js']) {
  cpSync(join(root, 'src', file), join(core, file));
}
cpSync(join(root, 'src', 'services'), join(core, 'services'), { recursive: true });

// 3. Backend no navegador + SQLite em WebAssembly
cpSync(join(root, 'pages', 'local-backend.js'), join(out, 'js', 'local-backend.js'));
for (const file of ['sql-wasm.js', 'sql-wasm.wasm']) cpSync(join(sqlJsDir, file), join(out, 'vendor', file));

// 4. Marca o index.html como modo demonstração
const indexPath = join(out, 'index.html');
const html = readFileSync(indexPath, 'utf8')
  .replace('<html lang="pt-BR">', '<html lang="pt-BR" data-mode="demo">')
  .replace('<script type="module"', '<script src="vendor/sql-wasm.js"></script>\n    <script type="module"');
writeFileSync(indexPath, html);
writeFileSync(join(out, '.nojekyll'), '');

console.log(`Versão estática gerada em ${out}`);
