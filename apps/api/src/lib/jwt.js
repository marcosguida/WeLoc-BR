import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const assinar = (usuarioId) =>
  jwt.sign({}, env.JWT_SEGREDO, { subject: usuarioId, expiresIn: '8h', algorithm: 'HS256' });

export const verificar = (token) => jwt.verify(token, env.JWT_SEGREDO, { algorithms: ['HS256'] });
