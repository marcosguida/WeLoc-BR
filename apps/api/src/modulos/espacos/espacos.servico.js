import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/prisma.js';
import { ErroApi, conflito, invalido, naoEncontrado } from '../../lib/erros.js';
import { meta, pular } from '../../lib/paginacao.js';
import { dateParaHora, horaParaDate } from '../../lib/datas.js';
import { arquivoExiste, removerArquivo, urlPublica, urlUploadAssinada } from '../../lib/storage.js';
import { travarEmpresaComPlano } from '../empresas/empresas.servico.js';

const MAX_FOTOS = 10;

/** Espaços que o usuário do painel enxerga. Atendente com lista vazia opera todos. */
export const filtroEspacos = (usuario) => ({
  empresa_id: usuario.empresaId,
  ...(usuario.perfil === 'atendente' && usuario.espacosPermitidos.length && { id: { in: usuario.espacosPermitidos } }),
});

/** 404 também para espaço de outra empresa: não revelamos que ele existe. */
export async function exigirEspaco(db, usuario, id) {
  const espaco = await db.espaco.findFirst({ where: { ...filtroEspacos(usuario), id }, select: { id: true, ativo: true } });
  if (!espaco) throw naoEncontrado('Espaço');
  return espaco;
}

const travarEspaco = (tx, id) => tx.$queryRaw`SELECT id FROM espaco WHERE id = ${id}::uuid FOR UPDATE`;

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

const resumo = { id: true, nome: true, capacidade: true, regiao: true, ativo: true, categoria: { select: { nome: true } } };

export async function listar(usuario, pag) {
  const where = filtroEspacos(usuario);
  const [data, total] = await Promise.all([
    prisma.espaco.findMany({ where, select: resumo, orderBy: { nome: 'asc' }, ...pular(pag) }),
    prisma.espaco.count({ where }),
  ]);
  return { data, meta: meta(pag, total) };
}

export async function obter(usuario, id) {
  await exigirEspaco(prisma, usuario, id);
  const e = await prisma.espaco.findUnique({
    where: { id },
    include: {
      categoria: { select: { id: true, nome: true } },
      fotos: { select: { id: true, caminho: true, ordem: true }, orderBy: { ordem: 'asc' } },
      horarios: { select: { id: true, dia_semana: true, abre: true, fecha: true }, orderBy: [{ dia_semana: 'asc' }, { abre: 'asc' }] },
      tarifas: { orderBy: [{ dia_semana: 'asc' }, { inicio: 'asc' }] },
    },
  });
  return {
    ...e,
    fotos: e.fotos.map((f) => ({ ...f, url: urlPublica(f.caminho) })),
    horarios: e.horarios.map(formatarHorario),
    tarifas: e.tarifas.map(formatarTarifa),
  };
}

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

// ---------- horários ----------

const formatarHorario = (h) => ({ ...h, abre: dateParaHora(h.abre), fecha: dateParaHora(h.fecha) });

const sobrepoe = (a, b) => a.inicio < b.fim && b.inicio < a.fim;

export async function definirHorarios(usuario, id, { horarios }) {
  for (const [i, a] of horarios.entries()) {
    for (const b of horarios.slice(i + 1)) {
      if (a.dia_semana === b.dia_semana && sobrepoe({ inicio: a.abre, fim: a.fecha }, { inicio: b.abre, fim: b.fecha })) {
        throw invalido('horarios_sobrepostos', 'Há horários sobrepostos no mesmo dia');
      }
    }
  }
  return prisma.$transaction(async (tx) => {
    await exigirEspaco(tx, usuario, id);
    await tx.horario_funcionamento.deleteMany({ where: { espaco_id: id } });
    await tx.horario_funcionamento.createMany({
      data: horarios.map((h) => ({ espaco_id: id, dia_semana: h.dia_semana, abre: horaParaDate(h.abre), fecha: horaParaDate(h.fecha) })),
    });
    const salvos = await tx.horario_funcionamento.findMany({
      where: { espaco_id: id },
      select: { id: true, dia_semana: true, abre: true, fecha: true },
      orderBy: [{ dia_semana: 'asc' }, { abre: 'asc' }],
    });
    return salvos.map(formatarHorario);
  });
}

// ---------- tarifas ----------

const camposTarifa = { id: true, modalidade: true, dia_semana: true, inicio: true, fim: true, valor_centavos: true };
const formatarTarifa = (t) => ({
  id: t.id, modalidade: t.modalidade, dia_semana: t.dia_semana, inicio: dateParaHora(t.inicio), fim: dateParaHora(t.fim), valor_centavos: t.valor_centavos,
});

/** RF05: faixas da mesma modalidade no mesmo dia não se sobrepõem; diária, no máximo uma por dia. */
async function validarFaixa(tx, espacoId, tarifa, ignorarId) {
  const doDia = await tx.tarifa.findMany({
    where: { espaco_id: espacoId, dia_semana: tarifa.dia_semana, modalidade: tarifa.modalidade, ...(ignorarId && { id: { not: ignorarId } }) },
    select: { inicio: true, fim: true },
  });
  const conflita = doDia.some((t) =>
    tarifa.modalidade === 'diaria' ? true : sobrepoe({ inicio: tarifa.inicio, fim: tarifa.fim }, { inicio: dateParaHora(t.inicio), fim: dateParaHora(t.fim) }),
  );
  if (conflita) throw invalido('tarifa_sobreposta', 'Já existe uma tarifa nessa faixa de horário para esse dia');
}

const dadosTarifa = (t) => ({ ...t, inicio: t.inicio && horaParaDate(t.inicio), fim: t.fim && horaParaDate(t.fim) });

export async function listarTarifas(usuario, id) {
  await exigirEspaco(prisma, usuario, id);
  const tarifas = await prisma.tarifa.findMany({ where: { espaco_id: id }, select: camposTarifa, orderBy: [{ dia_semana: 'asc' }, { inicio: 'asc' }] });
  return tarifas.map(formatarTarifa);
}

export const criarTarifa = (usuario, id, tarifa) =>
  prisma.$transaction(async (tx) => {
    await exigirEspaco(tx, usuario, id);
    await travarEspaco(tx, id);
    await validarFaixa(tx, id, tarifa);
    return formatarTarifa(await tx.tarifa.create({ data: { ...dadosTarifa(tarifa), espaco_id: id }, select: camposTarifa }));
  });

export const atualizarTarifa = (usuario, id, tarifaId, tarifa) =>
  prisma.$transaction(async (tx) => {
    await exigirEspaco(tx, usuario, id);
    await travarEspaco(tx, id);
    if (!(await tx.tarifa.findFirst({ where: { id: tarifaId, espaco_id: id }, select: { id: true } }))) throw naoEncontrado('Tarifa');
    await validarFaixa(tx, id, tarifa, tarifaId);
    return formatarTarifa(await tx.tarifa.update({ where: { id: tarifaId }, data: dadosTarifa(tarifa), select: camposTarifa }));
  });

export async function removerTarifa(usuario, id, tarifaId) {
  await exigirEspaco(prisma, usuario, id);
  const { count } = await prisma.tarifa.deleteMany({ where: { id: tarifaId, espaco_id: id } });
  if (count === 0) throw naoEncontrado('Tarifa');
}

// ---------- fotos ----------

const prefixoFotos = (empresaId, espacoId) => `${empresaId}/${espacoId}/`;

export async function gerarUrlUpload(usuario, id, { tipo }) {
  await exigirEspaco(prisma, usuario, id);
  if ((await prisma.espaco_foto.count({ where: { espaco_id: id } })) >= MAX_FOTOS) throw invalido('limite_fotos', `Máximo de ${MAX_FOTOS} fotos por espaço`);
  const caminho = `${prefixoFotos(usuario.empresaId, id)}${randomUUID()}.${tipo === 'image/png' ? 'png' : 'jpg'}`;
  return { caminho, url: await urlUploadAssinada(caminho), metodo: 'PUT', content_type: tipo };
}

export async function registrarFoto(usuario, id, { caminho }) {
  if (!new RegExp(`^${prefixoFotos(usuario.empresaId, id)}[0-9a-f-]{36}\\.(jpg|png)$`).test(caminho)) {
    throw invalido('caminho_invalido', 'Caminho de foto inválido para este espaço');
  }
  if (!(await arquivoExiste(caminho))) throw invalido('foto_nao_enviada', 'O arquivo ainda não foi enviado ao armazenamento');
  return prisma.$transaction(async (tx) => {
    await exigirEspaco(tx, usuario, id);
    await travarEspaco(tx, id);
    const total = await tx.espaco_foto.count({ where: { espaco_id: id } });
    if (total >= MAX_FOTOS) throw invalido('limite_fotos', `Máximo de ${MAX_FOTOS} fotos por espaço`);
    const f = await tx.espaco_foto.create({ data: { espaco_id: id, caminho, ordem: total }, select: { id: true, caminho: true, ordem: true } });
    return { ...f, url: urlPublica(f.caminho) };
  });
}

export async function removerFoto(usuario, id, fotoId) {
  await exigirEspaco(prisma, usuario, id);
  const foto = await prisma.espaco_foto.findFirst({ where: { id: fotoId, espaco_id: id }, select: { caminho: true } });
  if (!foto) throw naoEncontrado('Foto');
  await prisma.espaco_foto.delete({ where: { id: fotoId } });
  await removerArquivo(foto.caminho).catch(() => {});
}
