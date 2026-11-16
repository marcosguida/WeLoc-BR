import { prisma } from '../../lib/prisma.js';
import { naoEncontrado } from '../../lib/erros.js';

/** RN09: ativo, com foto, horário e tarifa, de empresa aprovada com assinatura em dia. */
export const publicavel = () => ({
  ativo: true,
  categoria: { ativo: true },
  fotos: { some: {} },
  horarios: { some: {} },
  tarifas: { some: {} },
  empresa: {
    status: 'aprovada',
    // cancelamento agendado: o espaço sai da vitrine quando o período coberto acaba
    assinatura: {
      OR: [{ status: 'ativa' }, { status: 'em_teste', teste_ate: { gt: new Date() } }],
      AND: [{ OR: [{ cancela_em: null }, { cancela_em: { gt: new Date() } }] }],
    },
  },
});

/** Espaço da vitrine com o que o motor de reservas precisa; 404 se não estiver publicável. */
export async function espacoParaReserva(id) {
  const espaco = await prisma.espaco.findFirst({
    where: { ...publicavel(), id },
    select: {
      id: true, nome: true, capacidade: true, exige_aprovacao: true, duracao_minima: true, intervalo_preparo: true,
      antecedencia_min: true, antecedencia_max: true, sinal_percentual: true, taxa_limpeza_centavos: true,
      horarios: { select: { dia_semana: true, abre: true, fecha: true } },
      tarifas: { select: { modalidade: true, dia_semana: true, inicio: true, fim: true, valor_centavos: true } },
      politica: { select: { nome: true, faixas: true, sinal_reembolsavel: true } },
      empresa: { select: { id: true, fidelidade_percentual: true, fidelidade_minimo: true } },
    },
  });
  if (!espaco) throw naoEncontrado('Espaço');
  return espaco;
}
