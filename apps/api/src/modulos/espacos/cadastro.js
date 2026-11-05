import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ErroApi, conflito, invalido } from '../../lib/erros.js';
import { removerArquivo } from '../../lib/storage.js';
import { criarRotas } from '../../lib/rota.js';
import { inteiro, params } from '../../lib/campos.js';
import { travarEmpresaComPlano } from '../empresas/empresa.js';
import { exigirEspaco } from './acesso.js';

const campos = {
  nome: z.string().trim().min(2).max(100),
  categoria_id: z.uuid(),
  politica_id: z.uuid().nullable(),
  descricao: z.string().trim().max(3000).nullable(),
  capacidade: inteiro(1, 10000),
  endereco: z.string().trim().min(5).max(200),
  regiao: z.string().trim().min(2).max(60),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  comodidades: z.array(z.string().trim().min(1).max(60)).max(30),
  regras: z.string().trim().max(3000).nullable(),
  exige_aprovacao: z.boolean(),
  duracao_minima: inteiro(15, 1440).meta({ description: 'minutos' }),
  intervalo_preparo: inteiro(0, 240).meta({ description: 'minutos' }),
  antecedencia_min: inteiro(0, 720).meta({ description: 'horas' }),
  antecedencia_max: inteiro(1, 730).meta({ description: 'dias' }),
  sinal_percentual: inteiro(0, 100),
  taxa_limpeza_centavos: inteiro(0, 10_000_000),
  ativo: z.boolean(),
};

const obrigatorios = ['nome', 'categoria_id', 'capacidade', 'endereco', 'regiao'];

async function validarReferencias(db, empresaId, { categoria_id, politica_id }) {
  if (categoria_id && !(await db.categoria.findFirst({ where: { id: categoria_id, ativo: true }, select: { id: true } }))) {
    throw invalido('categoria_invalida', 'Categoria inexistente');
  }
  if (politica_id && !(await db.politica_cancelamento.findFirst({ where: { id: politica_id, empresa_id: empresaId }, select: { id: true } }))) {
    throw invalido('politica_invalida', 'Política de cancelamento inexistente');
  }
}

async function exigirVagaNoPlano(tx, empresaId, ignorarId) {
  const { limite_espacos } = await travarEmpresaComPlano(tx, empresaId);
  if (limite_espacos === null) return;
  const ativos = await tx.espaco.count({ where: { empresa_id: empresaId, ativo: true, ...(ignorarId && { id: { not: ignorarId } }) } });
  if (ativos >= limite_espacos) throw new ErroApi(403, 'limite_plano', `Seu plano permite até ${limite_espacos} espaços ativos`);
}

export const resumo = { id: true, nome: true, capacidade: true, regiao: true, ativo: true, categoria: { select: { nome: true } } };

export async function criar(empresaId, dados) {
  return prisma.$transaction(async (tx) => {
    if (dados.ativo !== false) await exigirVagaNoPlano(tx, empresaId);
    else await travarEmpresaComPlano(tx, empresaId);
    await validarReferencias(tx, empresaId, dados);
    if (await tx.espaco.findFirst({ where: { empresa_id: empresaId, nome: dados.nome }, select: { id: true } })) {
      throw conflito('nome_em_uso', 'Já existe um espaço com esse nome na empresa');
    }
    return tx.espaco.create({ data: { ...dados, empresa_id: empresaId }, select: resumo });
  });
}

export async function atualizar(usuario, id, dados) {
  return prisma.$transaction(async (tx) => {
    const espaco = await exigirEspaco(tx, usuario, id);
    if (dados.ativo === true && !espaco.ativo) await exigirVagaNoPlano(tx, usuario.empresaId, id);
    await validarReferencias(tx, usuario.empresaId, dados);
    if (dados.nome && (await tx.espaco.findFirst({ where: { empresa_id: usuario.empresaId, nome: dados.nome, id: { not: id } }, select: { id: true } }))) {
      throw conflito('nome_em_uso', 'Já existe um espaço com esse nome na empresa');
    }
    return tx.espaco.update({ where: { id }, data: dados, select: resumo });
  });
}

export async function remover(usuario, id) {
  await exigirEspaco(prisma, usuario, id);
  if (await prisma.reserva.findFirst({ where: { espaco_id: id }, select: { id: true } })) {
    throw conflito('espaco_com_reservas', 'O espaço tem reservas; desative-o em vez de excluir');
  }
  const fotos = await prisma.espaco_foto.findMany({ where: { espaco_id: id }, select: { caminho: true } });
  await prisma.espaco.delete({ where: { id } });
  await Promise.allSettled(fotos.map((f) => removerArquivo(f.caminho)));
}

const s = {
  criar: z.strictObject(
    Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, obrigatorios.includes(k) ? v : v.optional()])),
  ),
  atualizar: z
    .strictObject(Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, v.optional()])))
    .refine((o) => Object.keys(o).length > 0, 'Informe ao menos um campo'),
};

const r = criarRotas('/espacos', 'Espaços');
const gestor = ['gestor'];

r.post('/', { resumo: 'Cadastra espaço (respeita o limite de espaços ativos do plano)', perfis: gestor, corpo: s.criar }, async (req) => ({
  data: await criar(req.usuario.empresaId, req.corpo),
}));

r.patch('/:id', { resumo: 'Atualiza, ativa ou desativa o espaço', perfis: gestor, params, corpo: s.atualizar }, async (req) => ({
  data: await atualizar(req.usuario, req.parametros.id, req.corpo),
}));

r.delete('/:id', { resumo: 'Exclui o espaço (só se não tiver reservas)', perfis: gestor, params, status: 204 }, (req) =>
  remover(req.usuario, req.parametros.id),
);

export default r;
