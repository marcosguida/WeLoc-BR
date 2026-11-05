import { z } from 'zod';
import { cpfValido, somenteDigitos } from './documentos.js';

// Campos de entrada usados por mais de um módulo.
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email('E-mail inválido'));
export const senha = z.string().min(8, 'A senha precisa de ao menos 8 caracteres').max(72);
export const nome = z.string().trim().min(3).max(120);
export const cpf = z.string().transform(somenteDigitos).refine(cpfValido, 'CPF inválido');
export const telefone = z.string().transform(somenteDigitos).pipe(z.string().regex(/^\d{10,13}$/, 'Telefone inválido'));
export const token = z.string().min(20).max(200);
export const aceiteTermos = z.literal(true, 'É preciso aceitar os termos de uso e a política de privacidade');
export const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm');
export const diaSemana = z.number().int().min(0).max(6).meta({ description: '0 = domingo' });
export const inteiro = (min, max) => z.number().int().min(min).max(max);

/** Parâmetro de rota mais comum: /:id */
export const params = z.strictObject({ id: z.uuid() });
