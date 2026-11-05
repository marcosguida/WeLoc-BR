import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { invalido, naoEncontrado } from '../../lib/erros.js';
import { dateParaHora, horaParaDate } from '../../lib/datas.js';
import { criarRotas } from '../../lib/rota.js';
import { diaSemana, hora, inteiro, params } from '../../lib/campos.js';
import { exigirEspaco, travarEspaco } from './acesso.js';
import { sobrepoe } from './horarios.js';

const tarifaBase = z.strictObject({
  modalidade: z.enum(['hora', 'periodo', 'diaria']),
  dia_semana: diaSemana,
  inicio: hora.nullable().default(null),
  fim: hora.nullable().default(null),
  valor_centavos: inteiro(1, 100_000_000),
});

// diária vale o dia todo; hora e período exigem a faixa de horário
const regraFaixa = (t) => (t.modalidade === 'diaria' ? t.inicio === null && t.fim === null : t.inicio !== null && t.fim !== null && t.inicio < t.fim);

const mensagemFaixa = { message: 'Hora e período exigem inicio < fim; diária não tem faixa de horário' };

const camposTarifa = { id: true, modalidade: true, dia_semana: true, inicio: true, fim: true, valor_centavos: true };

export const formatarTarifa = (t) => ({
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

const s = {
  tarifa: tarifaBase.refine(regraFaixa, mensagemFaixa),
  paramsTarifa: z.strictObject({ id: z.uuid(), tarifaId: z.uuid() }),
};

const r = criarRotas('/espacos', 'Espaços');
const gestor = ['gestor'];

r.get('/:id/tarifas', { resumo: 'Lista as tarifas do espaço', perfis: gestor, params }, async (req) => ({
  data: await listarTarifas(req.usuario, req.parametros.id),
}));

r.post('/:id/tarifas', { resumo: 'Cria tarifa (faixas do mesmo dia não se sobrepõem)', perfis: gestor, params, corpo: s.tarifa }, async (req) => ({
  data: await criarTarifa(req.usuario, req.parametros.id, req.corpo),
}));

r.put('/:id/tarifas/:tarifaId', { resumo: 'Substitui uma tarifa', perfis: gestor, params: s.paramsTarifa, corpo: s.tarifa }, async (req) => ({
  data: await atualizarTarifa(req.usuario, req.parametros.id, req.parametros.tarifaId, req.corpo),
}));

r.delete('/:id/tarifas/:tarifaId', { resumo: 'Remove uma tarifa', perfis: gestor, params: s.paramsTarifa, status: 204 }, (req) =>
  removerTarifa(req.usuario, req.parametros.id, req.parametros.tarifaId),
);

export default r;
