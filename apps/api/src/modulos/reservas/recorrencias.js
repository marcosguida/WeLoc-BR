import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ErroApi, invalido, naoEncontrado } from '../../lib/erros.js';
import { dateParaDia, dateParaHora, hoje, horaParaDate } from '../../lib/datas.js';
import { criarRotas } from '../../lib/rota.js';
import { diaSemana, email, hora, nome, params, telefone } from '../../lib/campos.js';
import { espacoParaReserva } from '../publico/publicavel.js';
import { exigirEspaco, filtroEspacos } from '../espacos/acesso.js';
import { clienteDoBalcao } from './balcao.js';
import { gravar } from './gravar.js';
import { notificar } from '../notificacoes.js';
import { datasDaSerie, pedidoDe, verificar } from './serie.js';

const s = {
  criar: z
    .strictObject({
      espaco_id: z.uuid(),
      cliente: z.strictObject({ nome, email, telefone: telefone.optional() }),
      frequencia: z.enum(['semanal', 'quinzenal']),
      dia_semana: diaSemana,
      inicio: hora,
      fim: hora,
      data_inicio: z.iso.date(),
      data_fim: z.iso.date().optional().meta({ description: 'sem término: renova até 3 meses à frente' }),
      convidados: z.number().int().min(1).max(10000),
      observacoes: z.string().trim().max(500).optional(),
      simular: z.boolean().default(false).meta({ description: 'true: só lista as datas e os conflitos, sem gravar (UC10 3a)' }),
    })
    .refine((r) => r.inicio < r.fim, 'inicio deve ser antes de fim')
    .refine((r) => !r.data_fim || r.data_fim >= r.data_inicio, 'data_fim não pode ser antes de data_inicio'),
};

/** RF14: cria a série e as ocorrências livres; as datas que não puderam ser reservadas voltam em `conflitos`. */
export async function criarSerie(usuario, { cliente, simular, ...r }) {
  await exigirEspaco(prisma, usuario, r.espaco_id);
  // mensalista reserva com meses de antecedência: as antecedências do espaço valem só para a vitrine
  const espaco = { ...(await espacoParaReserva(r.espaco_id)), antecedencia_min: 0, antecedencia_max: 730 };
  const datas = datasDaSerie(r);
  if (!datas.length) throw invalido('serie_vazia', 'Nenhuma data da série cai no período');
  if (simular) return { datas, conflitos: await verificar(espaco, r, datas) };

  const clienteId = await clienteDoBalcao(cliente);
  const serie = await prisma.recorrencia.create({
    data: {
      espaco_id: r.espaco_id, cliente_id: clienteId, frequencia: r.frequencia, dia_semana: r.dia_semana,
      inicio: horaParaDate(r.inicio), fim: horaParaDate(r.fim), data_inicio: new Date(r.data_inicio), data_fim: r.data_fim ? new Date(r.data_fim) : null,
    },
    select: { id: true },
  });
  const criadas = [];
  const conflitos = [];
  // uma de cada vez: cada ocorrência passa pela mesma checagem e restrição do banco que uma reserva avulsa (RN13)
  for (const data of datas) {
    try {
      const { id, codigo, inicio, fim, valor_total_centavos } = await gravar(espaco, clienteId, pedidoDe(r, data), { status: 'confirmada', origem: 'recorrencia', recorrenciaId: serie.id });
      criadas.push({ id, codigo, data, inicio, fim, valor_total_centavos });
    } catch (e) {
      if (!(e instanceof ErroApi)) throw e;
      conflitos.push({ data, codigo: e.codigo, mensagem: e.message });
    }
  }
  return { id: serie.id, criadas, conflitos };
}

/** Encerra a série hoje: cancela só as ocorrências que ainda não começaram. */
export async function encerrar(usuario, id) {
  const serie = await prisma.recorrencia.findFirst({ where: { id, espaco: filtroEspacos(usuario) }, select: { cliente_id: true, espaco: { select: { nome: true } } } });
  if (!serie) throw naoEncontrado('Recorrência');
  const encerrada = await prisma.$transaction(async (tx) => {
    const canceladas = await tx.$executeRaw`
      UPDATE reserva SET status = 'cancelada', expira_em = NULL, atualizado_em = now()
       WHERE recorrencia_id = ${id}::uuid AND lower(periodo) > now() AND status IN ('pre_reserva', 'aguardando_aprovacao', 'confirmada')`;
    const r = await tx.recorrencia.update({ where: { id }, data: { ativa: false, data_fim: new Date(hoje()) } });
    return { id, ativa: r.ativa, data_inicio: dateParaDia(r.data_inicio), data_fim: dateParaDia(r.data_fim), inicio: dateParaHora(r.inicio), fim: dateParaHora(r.fim), canceladas };
  });
  if (encerrada.canceladas) {
    await notificar({ id: serie.cliente_id }, {
      tipo: 'reserva_cancelada', titulo: 'Horário fixo encerrado',
      mensagem: `${serie.espaco.nome}: ${encerrada.canceladas} reserva(s) futura(s) do seu horário fixo foram canceladas.`, link: '/minhas-reservas', email: true,
    });
  }
  return encerrada;
}

const r = criarRotas('/recorrencias', 'Recorrências');

r.post('/', { resumo: 'Cria a série recorrente (ou simula e lista os conflitos)', corpo: s.criar, perfis: ['gestor', 'atendente'] }, async (req) => ({
  data: await criarSerie(req.usuario, req.corpo),
}));

r.post('/:id/encerrar', { resumo: 'Encerra a série e cancela as ocorrências futuras', params, perfis: ['gestor', 'atendente'], status: 200 }, async (req) => ({
  data: await encerrar(req.usuario, req.parametros.id),
}));

export default r;
