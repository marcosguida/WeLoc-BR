import { z } from 'zod';
import { cpfValido, somenteDigitos } from '../../lib/documentos.js';
import { idade } from '../../lib/datas.js';

// Peças reutilizadas por empresas, equipe e eu.
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email('E-mail inválido'));
export const senha = z.string().min(8, 'A senha precisa de ao menos 8 caracteres').max(72);
export const nome = z.string().trim().min(3).max(120);
export const cpf = z.string().transform(somenteDigitos).refine(cpfValido, 'CPF inválido');
export const telefone = z.string().transform(somenteDigitos).pipe(z.string().regex(/^\d{10,13}$/, 'Telefone inválido'));
export const token = z.string().min(20).max(200);

export const cadastro = z.strictObject({
  nome,
  cpf,
  data_nascimento: z.iso.date().refine((d) => idade(d) >= 18, 'É preciso ter 18 anos ou mais'),
  email,
  telefone,
  senha,
  whatsapp_optin: z.boolean().default(false),
  aceite_termos: z.literal(true, 'É preciso aceitar os termos de uso e a política de privacidade'),
});

export const login = z.strictObject({ email, senha: z.string().min(1).max(200) });
export const verificarEmail = z.strictObject({ token });
export const esqueciSenha = z.strictObject({ email });
export const redefinirSenha = z.strictObject({ token, nova_senha: senha });
