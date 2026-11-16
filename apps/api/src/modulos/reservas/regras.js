import dayjs from 'dayjs';
import { invalido } from '../../lib/erros.js';
import { FUSO, dateParaHora, localParaUtc } from '../../lib/datas.js';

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

/**
 * RN05 e RN03 para o pedido `d`: capacidade, funcionamento, duração e antecedência; devolve período e valores.
 * `descontoPercentual` (Cliente Fiel) sai do total, e o sinal é calculado sobre o total já com desconto.
 */
export function aplicarRegras(espaco, d, descontoPercentual = 0) {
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

  const cheio = base + espaco.taxa_limpeza_centavos;
  const desconto = Math.round((cheio * descontoPercentual) / 100);
  const total = cheio - desconto;
  const sinal = Math.round((total * espaco.sinal_percentual) / 100);
  return { inicio, termino, total, sinal, desconto };
}
