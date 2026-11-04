import pino from 'pino';
import { env } from '../config/env.js';

const sensiveis = ['senha', 'senha_atual', 'nova_senha', 'senha_hash', 'token', 'cpf', 'cnpj', 'email', 'telefone', 'whatsapp'];

export const log = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : 'info',
  redact: {
    paths: [
      'req.headers.authorization',
      ...sensiveis,
      ...sensiveis.map((c) => `*.${c}`),
      ...sensiveis.map((c) => `*.*.${c}`),
    ],
    censor: '[oculto]',
  },
});
