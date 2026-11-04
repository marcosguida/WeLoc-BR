import { z } from 'zod';
import { cnpjValido, normalizarCnpj, somenteDigitos } from '../../lib/documentos.js';
import { cpf, email, nome, senha, telefone } from '../auth/auth.schemas.js';

const texto = (max) => z.string().trim().min(2).max(max);
const cep = z.string().transform(somenteDigitos).pipe(z.string().length(8, 'CEP inválido'));

const dadosEmpresa = {
  razao_social: texto(150),
  nome_fantasia: texto(100),
  email,
  whatsapp: telefone,
  endereco: texto(200),
  cep,
};

export const cadastro = z.strictObject({
  cnpj: z.string().transform(normalizarCnpj).refine(cnpjValido, 'CNPJ inválido'),
  ...dadosEmpresa,
  responsavel: z.strictObject({ nome, cpf, email, telefone, senha }),
  aceite_termos: z.literal(true, 'É preciso aceitar os termos de uso e a política de privacidade'),
});

export const atualizar = z
  .strictObject(Object.fromEntries(Object.entries(dadosEmpresa).map(([k, v]) => [k, v.optional()])))
  .refine((o) => Object.keys(o).length > 0, 'Informe ao menos um campo');
