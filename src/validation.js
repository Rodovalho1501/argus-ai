import { badRequest } from './errors.js';

/**
 * Valida um objeto de entrada a partir de regras simples por campo.
 * Lança 400 com o mapa `fields` (campo → mensagem) quando algo é inválido.
 */
export function validate(input, rules) {
  const body = input && typeof input === 'object' ? input : {};
  const data = {};
  const fields = {};

  for (const [key, rule] of Object.entries(rules)) {
    const raw = body[key];

    if (rule.type === 'id') {
      const id = Number(raw);
      if (!Number.isInteger(id) || id <= 0) fields[key] = `Selecione ${rule.label}.`;
      else data[key] = id;
      continue;
    }

    if (rule.type === 'boolean') {
      data[key] = raw === undefined ? rule.default : Boolean(raw);
      continue;
    }

    if (rule.type === 'enum') {
      if (!rule.values.includes(raw)) fields[key] = `Escolha ${rule.label}.`;
      else data[key] = raw;
      continue;
    }

    // texto
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (!value) {
      if (rule.required) fields[key] = `Informe ${rule.label}.`;
      else data[key] = null;
      continue;
    }
    if (rule.min && value.length < rule.min) {
      fields[key] = `Use pelo menos ${rule.min} caracteres.`;
    } else if (rule.max && value.length > rule.max) {
      fields[key] = `Use no máximo ${rule.max} caracteres.`;
    } else if (rule.url && !isHttpUrl(value)) {
      fields[key] = 'Informe um endereço começando com http:// ou https://.';
    } else {
      data[key] = value;
    }
  }

  if (Object.keys(fields).length) throw badRequest('Revise os campos destacados.', fields);
  return data;
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}
