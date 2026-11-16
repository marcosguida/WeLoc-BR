import { prisma } from '../../lib/prisma.js';
import { naoEncontrado } from '../../lib/erros.js';
import { dateParaHora } from '../../lib/datas.js';
import { urlPublica } from '../../lib/storage.js';
import { criarRotas } from '../../lib/rota.js';
import { params } from '../../lib/campos.js';
import { publicavel } from './publicavel.js';
import { registrar } from '../admin/comportamento.js';

export async function obter(id) {
  const e = await prisma.espaco.findFirst({
    where: { ...publicavel(), id },
    select: {
      id: true, nome: true, descricao: true, capacidade: true, endereco: true, regiao: true, latitude: true, longitude: true,
      comodidades: true, regras: true, exige_aprovacao: true, duracao_minima: true, antecedencia_min: true, antecedencia_max: true,
      sinal_percentual: true, taxa_limpeza_centavos: true,
      categoria: { select: { nome: true } },
      empresa: { select: { nome_fantasia: true, whatsapp: true, fidelidade_percentual: true, fidelidade_minimo: true } },
      politica: { select: { nome: true, faixas: true, sinal_reembolsavel: true } },
      fotos: { select: { caminho: true }, orderBy: { ordem: 'asc' } },
      horarios: { select: { dia_semana: true, abre: true, fecha: true }, orderBy: [{ dia_semana: 'asc' }, { abre: 'asc' }] },
      tarifas: { select: { modalidade: true, dia_semana: true, inicio: true, fim: true, valor_centavos: true }, orderBy: [{ dia_semana: 'asc' }, { inicio: 'asc' }] },
    },
  });
  if (!e) throw naoEncontrado('Espaço');
  const notas = await prisma.avaliacao.aggregate({ where: { espaco_id: id, oculta: false }, _avg: { nota: true }, _count: true });

  return {
    ...e,
    categoria: e.categoria.nome,
    fotos: e.fotos.map((f) => urlPublica(f.caminho)),
    horarios: e.horarios.map((h) => ({ ...h, abre: dateParaHora(h.abre), fecha: dateParaHora(h.fecha) })),
    tarifas: e.tarifas.map((t) => ({ ...t, inicio: dateParaHora(t.inicio), fim: dateParaHora(t.fim) })),
    avaliacoes: { media: notas._avg.nota, total: notas._count },
  };
}

const r = criarRotas('/publico', 'Vitrine pública');

r.get('/espacos/:id', { resumo: 'Página pública do espaço', params }, async (req) => {
  const data = await obter(req.parametros.id);
  await registrar({ tipo: 'visita_espaco', espaco_id: data.id });
  return { data };
});

export default r;
