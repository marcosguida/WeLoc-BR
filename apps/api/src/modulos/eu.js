import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { ErroApi, conflito } from '../lib/erros.js';
import { dateParaDia } from '../lib/datas.js';
import { criarRotas } from '../lib/rota.js';
import { nome, telefone } from '../lib/campos.js';
import { TIPOS } from './notificacoes.js';

const s = {
  atualizar: z
    .strictObject({
      nome: nome.optional(),
      telefone: telefone.optional(),
      whatsapp_optin: z.boolean().optional(),
      preferencias: z
        .strictObject({
          lembretes_email: z.boolean().optional(),
          novidades_email: z.boolean().optional(),
          avisos: z
            .partialRecord(z.enum(TIPOS), z.strictObject({ sistema: z.boolean() }))
            .optional()
            .meta({ description: 'RF17: por tipo de evento, se o aviso aparece no sino' }),
        })
        .optional(),
    })
    .refine((o) => Object.keys(o).length > 0, 'Informe ao menos um campo'),
  excluir: z.strictObject({ senha: z.string().min(1).max(200) }),
};

export async function exportar(usuarioId) {
  const u = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: {
      id: true, nome: true, cpf: true, data_nascimento: true, email: true, telefone: true, tipo: true,
      whatsapp_optin: true, whatsapp_optin_em: true, termos_versao: true, termos_aceitos_em: true,
      preferencias: true, email_verificado_em: true, criado_em: true,
      membro: { select: { perfil: true, empresa: { select: { cnpj: true, nome_fantasia: true } } } },
      reservas: { select: { codigo: true, status: true, convidados: true, valor_total_centavos: true, criado_em: true, espaco: { select: { nome: true } } } },
      avaliacoes: { select: { nota: true, comentario: true, criado_em: true, espaco: { select: { nome: true } } } },
    },
  });
  return { ...u, data_nascimento: dateParaDia(u.data_nascimento), exportado_em: new Date() };
}

export async function atualizar(usuarioId, { preferencias, whatsapp_optin, ...dados }) {
  const atual = await prisma.usuario.findUnique({ where: { id: usuarioId }, select: { preferencias: true, whatsapp_optin: true } });
  return prisma.usuario.update({
    where: { id: usuarioId },
    data: {
      ...dados,
      // avisos é mesclado por tipo: mudar um evento não apaga a escolha dos outros
      ...(preferencias && { preferencias: { ...atual.preferencias, ...preferencias, ...(preferencias.avisos && { avisos: { ...atual.preferencias.avisos, ...preferencias.avisos } }) } }),
      // whatsapp_optin_em guarda a data da última decisão (consentimento ou revogação)
      ...(whatsapp_optin !== undefined && whatsapp_optin !== atual.whatsapp_optin && { whatsapp_optin, whatsapp_optin_em: new Date() }),
    },
    select: { id: true, nome: true, telefone: true, whatsapp_optin: true, whatsapp_optin_em: true, preferencias: true },
  });
}

/** Apaga os dados pessoais do usuário e o vínculo com empresa; o id continua nas reservas e lançamentos. */
export async function anonimizar(tx, id) {
  await tx.membro_empresa.deleteMany({ where: { usuario_id: id } });
  await tx.token.deleteMany({ where: { usuario_id: id } });
  await tx.usuario.update({
    where: { id },
    data: {
      nome: 'Usuário excluído', cpf: null, email: `excluido-${id}@anonimo.invalid`, telefone: null, data_nascimento: null,
      senha_hash: randomBytes(32).toString('hex'), whatsapp_optin: false, preferencias: {}, excluido_em: new Date(),
    },
  });
}

/**
 * LGPD: anonimiza em vez de apagar. Reservas, pagamentos e lançamentos continuam ligados ao id,
 * mas sem nenhum dado que identifique a pessoa.
 */
export async function excluir(usuarioLogado, { senha }) {
  const u = await prisma.usuario.findUnique({ where: { id: usuarioLogado.id }, select: { senha_hash: true } });
  if (!(await bcrypt.compare(senha, u.senha_hash))) throw new ErroApi(401, 'senha_incorreta', 'Senha incorreta');

  await prisma.$transaction(async (tx) => {
    if (usuarioLogado.perfil === 'gestor') {
      await tx.$queryRaw`SELECT id FROM empresa WHERE id = ${usuarioLogado.empresaId}::uuid FOR UPDATE`;
      const gestores = await tx.membro_empresa.count({ where: { empresa_id: usuarioLogado.empresaId, perfil: 'gestor' } });
      if (gestores <= 1) throw conflito('unico_gestor', 'Você é o único gestor da empresa. Promova outro membro antes de excluir a conta.');
    }
    await anonimizar(tx, usuarioLogado.id);
  });
}

const r = criarRotas('/eu', 'Minha conta (LGPD)');

r.get('/dados', { resumo: 'Exporta meus dados pessoais em JSON', perfis: [] }, async (req) => ({ data: await exportar(req.usuario.id) }));

r.patch('/', { resumo: 'Atualiza nome, telefone, preferências e consentimento de WhatsApp', perfis: [], corpo: s.atualizar }, async (req) => ({
  data: await atualizar(req.usuario.id, req.corpo),
}));

r.delete('/', { resumo: 'Exclui a conta por anonimização (exige a senha)', perfis: [], corpo: s.excluir, status: 204 }, (req) => excluir(req.usuario, req.corpo));

export default r;
