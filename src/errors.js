/** Erro de domínio com status HTTP associado. */
export class AppError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.fields = fields;
  }
}

export const badRequest = (message, fields) => new AppError(400, message, fields);
export const unauthorized = (message = 'Sessão expirada. Entre novamente.') => new AppError(401, message);
export const forbidden = (message = 'Você não tem permissão para esta ação.') => new AppError(403, message);
export const notFound = (message = 'Recurso não encontrado.') => new AppError(404, message);
export const conflict = (message) => new AppError(409, message);
