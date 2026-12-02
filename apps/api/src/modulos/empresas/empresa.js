import { z } from 'zod';
import { somenteDigitos } from '../../lib/documentos.js';
import { prisma } from '../../lib/prisma.js';
import { ErroApi } from '../../lib/erros.js';
import { criarRotas } from '../../lib/rota.js';
import { email, telefone } from '../../lib/campos.js';
import { publicavel } from '../publico/publicavel.js';

const texto = (max) => z.string().trim().min(2).max(max);

const cep = z.string().transform(somenteDigitos).pipe(z.string().length(8, 'CEP inválido'));

export const dadosEmpresa = {
  razao_social: texto(150),
  nome_fantasia: texto(100),
  email,
  whatsapp: telefone,
  endereco: texto(200),
  cep,
};

const campos = {
  id: true, cnpj: true, razao_social: true, nome_fantasia: true, email: true, whatsapp: true,
  endereco: true, cep: true, status: true, aprovada_em: true, fidelidade_percentual: true, fidelidade_minimo: true,
};

export const obter = (empresaId) =>
  prisma.empresa.findUnique({
    where: { id: empresaId },
    select: {
      ...campos,
      assinatura: { select: { status: true, teste_ate: true, plano: { select: { nome: true, limite_espacos: true, limite_membros: true } } } },
    },
  });

export const atualizar = (empresaId, dados) => prisma.empresa.update({ where: { id: empresaId }, data: dados, select: campos });

/**
 * Dentro de uma transação: trava a linha da empresa (requisições concorrentes esperam aqui, então a
 * contagem que vem depois não estoura limites) e devolve os limites do plano. Exige empresa aprovada em dia.
 */
export async function travarEmpresaComPlano(tx, empresaId) {
  await tx.$queryRaw`SELECT id FROM empresa WHERE id = ${empresaId}::uuid FOR UPDATE`;
  const empresa = await tx.empresa.findUnique({
    where: { id: empresaId },
    select: { status: true, assinatura: { select: { status: true, teste_ate: true, plano: { select: { limite_espacos: true, limite_membros: true } } } } },
  });
  const a = empresa.assinatura;
  const emDia = a?.status === 'ativa' || (a?.status === 'em_teste' && a.teste_ate > new Date());
  if (empresa.status !== 'aprovada' || !emDia) {
    throw new ErroApi(403, 'empresa_nao_aprovada', 'A empresa precisa estar aprovada e com a assinatura em dia');
  }
  return empresa.assinatura.plano;
}

const s = {
  atualizar: z
    .strictObject({
      ...Object.fromEntries(Object.entries(dadosEmpresa).map(([k, v]) => [k, v.optional()])),
      fidelidade_percentual: z.number().int().min(0).max(30).optional().meta({ description: 'Cliente Fiel: desconto em %, 0 desliga' }),
      fidelidade_minimo: z.number().int().min(1).max(20).optional().meta({ description: 'reservas concluídas para ganhar o desconto' }),
    })
    .refine((o) => Object.keys(o).length > 0, 'Informe ao menos um campo'),
};

/** Checklist do painel: o que falta para o primeiro espaço aparecer na vitrine. */
export async function primeirosPassos(empresaId) {
  const doEspaco = (extra) => prisma.espaco.count({ where: { empresa_id: empresaId, ativo: true, ...extra } });
  const [espaco, horario, tarifa, foto, politica, documento, publicado] = await Promise.all([
    doEspaco({}), doEspaco({ horarios: { some: {} } }), doEspaco({ tarifas: { some: {} } }), doEspaco({ fotos: { some: {} } }),
    prisma.politica_cancelamento.count({ where: { empresa_id: empresaId } }),
    prisma.documento_empresa.count({ where: { empresa_id: empresaId } }),
    prisma.espaco.count({ where: { ...publicavel(), empresa_id: empresaId } }),
  ]);
  return { espaco: espaco > 0, horario: horario > 0, tarifa: tarifa > 0, foto: foto > 0, politica: politica > 0, documento: documento > 0, publicado: publicado > 0 };
}

const r = criarRotas('', 'Empresa');

r.get('/empresa/primeiros-passos', { resumo: 'O que falta para publicar o primeiro espaço', perfis: ['gestor'] }, async (req) => ({ data: await primeirosPassos(req.usuario.empresaId) }));

r.get('/empresa', { resumo: 'Dados da minha empresa', perfis: ['gestor', 'atendente'] }, async (req) => ({ data: await obter(req.usuario.empresaId) }));

r.patch('/empresa', { resumo: 'Atualiza os dados da minha empresa', perfis: ['gestor'], corpo: s.atualizar }, async (req) => ({
  data: await atualizar(req.usuario.empresaId, req.corpo),
}));

export default r;
