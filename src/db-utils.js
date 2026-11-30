// Utilitários de banco sem dependências do Node — usados também no navegador.

/** Executa `fn` dentro de uma transação, desfazendo tudo em caso de erro. */
export function transaction(db, fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export const nowIso = () => new Date().toISOString();
