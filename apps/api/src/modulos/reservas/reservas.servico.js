import { randomInt } from 'node:crypto';
import dayjs from 'dayjs';
import { prisma } from '../../lib/prisma.js';
import { ErroApi, invalido } from '../../lib/erros.js';
import { FUSO, dateParaHora, localParaUtc } from '../../lib/datas.js';
import { espacoParaReserva, livres, ocupacao } from '../publico/publico.servico.js';

const PRE_RESERVA_MIN = 30; // RN02
const APROVACAO_MIN = 24 * 60; // RF09: a empresa responde em até 24 h

const minutos = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

/**
 * RN03: valor da tarifa em centavos para [inicio, fim) ('HH:mm') num dia; null se nenhuma tarifa cobre o horário.
 * Por hora, cada faixa cobra os minutos que caem nela (17h–19h com R$ 80 até 18h e R$ 120 depois = R$ 200).
 */
export function precoBase(tarifasDoDia, modalidade, inicio, fim) {
  const doTipo = tarifasDoDia.filter((t) => t.modalidade === modalidade);
  if (modalidade === 'diaria') return doTipo[0]?.valor_centavos ?? null;
  if (modalidade === 'periodo') return doTipo.find((t) => t.inicio === inicio && t.fim === fim)?.valor_centavos ?? null;
  const [a, b] = [minutos(inicio), minutos(fim)];
  let coberto = 0;
  let soma = 0;
  for (const t of doTipo) {
    const m = Math.min(b, minutos(t.fim)) - Math.max(a, minutos(t.inicio));
    if (m > 0) {
      coberto += m;
      soma += m * t.valor_centavos;
    }
  }
  return coberto === b - a ? Math.round(soma / 60) : null;
}

/** RN05: erro se o início (ms) não respeita as antecedências do espaço. */
export function erroAntecedencia({ antecedencia_min, antecedencia_max }, inicio, agora = Date.now()) {
  if (inicio < agora + antecedencia_min * 36e5) {
    return invalido('antecedencia_minima', antecedencia_min ? `Reserve com pelo menos ${antecedencia_min} horas de antecedência` : 'Esse horário já passou');
  }
  if (inicio > agora + antecedencia_max * 864e5) {
    return invalido('antecedencia_maxima', `Reserve com no máximo ${antecedencia_max} dias de antecedência`);
  }
}

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem 0/O e 1/I, para ditar por telefone
const novoCodigo = () => Array.from({ length: 8 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');

const MSG_OCUPADO = 'Esse horário acabou de ser ocupado. Escolha outro.';
const violouExclusao = (e) => /23P01|reserva_sem_sobreposicao/.test(`${e?.message} ${JSON.stringify(e?.meta ?? {})}`);

export async function criar(clienteId, d) {
  const cliente = await prisma.usuario.findUnique({ where: { id: clienteId }, select: { email_verificado_em: true } });
  if (!cliente.email_verificado_em) throw new ErroApi(403, 'email_nao_verificado', 'Confirme seu e-mail antes de reservar');
  // RN10 (18+) já é garantida no cadastro do cliente

  const espaco = await espacoParaReserva(d.espaco_id);
  if (d.convidados > espaco.capacidade) throw invalido('acima_da_capacidade', `Este espaço comporta até ${espaco.capacidade} pessoas`);

  const dia = dayjs.tz(d.data, FUSO).day();
  const horarios = espaco.horarios.filter((h) => h.dia_semana === dia).map((h) => ({ abre: dateParaHora(h.abre), fecha: dateParaHora(h.fecha) }));
  if (!horarios.length) throw invalido('espaco_fechado', 'O espaço não abre nesse dia');

  // diária ocupa o dia de funcionamento inteiro
  const [ini, fim] = d.modalidade === 'diaria'
    ? [horarios.map((h) => h.abre).sort()[0], horarios.map((h) => h.fecha).sort().at(-1)]
    : [d.inicio, d.fim];
  if (d.modalidade !== 'diaria' && !horarios.some((h) => h.abre <= ini && fim <= h.fecha)) {
    throw invalido('fora_do_funcionamento', 'O horário escolhido está fora do funcionamento do espaço');
  }
  if (minutos(fim) - minutos(ini) < espaco.duracao_minima) {
    throw invalido('duracao_minima', `A reserva precisa ter pelo menos ${espaco.duracao_minima} minutos`);
  }

  const inicio = localParaUtc(d.data, ini);
  const termino = localParaUtc(d.data, fim);
  const antecedencia = erroAntecedencia(espaco, inicio.getTime());
  if (antecedencia) throw antecedencia;

  const tarifas = espaco.tarifas
    .filter((t) => t.dia_semana === dia)
    .map((t) => ({ ...t, inicio: dateParaHora(t.inicio), fim: dateParaHora(t.fim) }));
  const base = precoBase(tarifas, d.modalidade, ini, fim);
  if (base === null) throw invalido('sem_tarifa', 'Não há tarifa para o horário escolhido');

  const total = base + espaco.taxa_limpeza_centavos;
  const sinal = Math.round((total * espaco.sinal_percentual) / 100);
  const status = espaco.exige_aprovacao ? 'aguardando_aprovacao' : 'pre_reserva';
  const expiraEm = new Date(Date.now() + (espaco.exige_aprovacao ? APROVACAO_MIN : PRE_RESERVA_MIN) * 60e3);
  const fimBloqueio = new Date(termino.getTime() + espaco.intervalo_preparo * 60e3);
  const politica = espaco.politica ? JSON.stringify(espaco.politica) : null;

  try {
    const [reserva] = await prisma.$transaction(async (tx) => {
      // A rotina de expiração também faz isto; aqui o horário de uma pré-reserva vencida é liberado na hora.
      await tx.$executeRaw`
        UPDATE reserva SET status = 'expirada', atualizado_em = now()
         WHERE espaco_id = ${espaco.id}::uuid AND status IN ('pre_reserva', 'aguardando_aprovacao') AND expira_em <= now()`;
      // bloqueios só são vistos aqui; reservas, também pela restrição do banco, que resolve a corrida
      if ((await ocupacao(tx, espaco.id, espaco.intervalo_preparo, inicio, termino)).length) throw new ErroApi(409, 'horario_ocupado', MSG_OCUPADO);
      return tx.$queryRaw`
        INSERT INTO reserva (codigo, espaco_id, cliente_id, periodo, periodo_bloqueio, convidados, status,
                             valor_total_centavos, valor_sinal_centavos, origem, expira_em, observacoes, politica_cancelamento)
        VALUES (${novoCodigo()}, ${espaco.id}::uuid, ${clienteId}::uuid,
                tstzrange(${inicio}::timestamptz, ${termino}::timestamptz), tstzrange(${inicio}::timestamptz, ${fimBloqueio}::timestamptz),
                ${d.convidados}, ${status}::status_reserva, ${total}, ${sinal}, 'vitrine', ${expiraEm}::timestamptz,
                ${d.observacoes ?? null}, ${politica}::jsonb)
        RETURNING id, codigo, status, lower(periodo) AS inicio, upper(periodo) AS fim, convidados,
                  valor_total_centavos, valor_sinal_centavos, expira_em`;
    });
    return {
      ...reserva,
      saldo_centavos: reserva.valor_total_centavos - reserva.valor_sinal_centavos,
      espaco: { id: espaco.id, nome: espaco.nome },
      politica_cancelamento: espaco.politica,
    };
  } catch (e) {
    if (e.codigo !== 'horario_ocupado' && !violouExclusao(e)) throw e;
    // UC03 5a: avisa e sugere os horários livres do mesmo dia
    const [{ livres: sugestoes }] = await livres(espaco, d.data, d.data);
    throw new ErroApi(409, 'horario_ocupado', MSG_OCUPADO, { livres: sugestoes });
  }
}
