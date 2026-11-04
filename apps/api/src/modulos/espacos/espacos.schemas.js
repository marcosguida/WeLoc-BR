import { z } from 'zod';
import { paginacao } from '../../lib/paginacao.js';

export const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm');
const diaSemana = z.number().int().min(0).max(6).meta({ description: '0 = domingo' });
const inteiro = (min, max) => z.number().int().min(min).max(max);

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

export const criar = z.strictObject(
  Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, obrigatorios.includes(k) ? v : v.optional()])),
);

export const atualizar = z
  .strictObject(Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, v.optional()])))
  .refine((o) => Object.keys(o).length > 0, 'Informe ao menos um campo');

export const listar = z.strictObject({ ...paginacao });

export const params = z.strictObject({ id: z.uuid() });
export const paramsTarifa = z.strictObject({ id: z.uuid(), tarifaId: z.uuid() });
export const paramsFoto = z.strictObject({ id: z.uuid(), fotoId: z.uuid() });

export const horarios = z.strictObject({
  horarios: z
    .array(z.strictObject({ dia_semana: diaSemana, abre: hora, fecha: hora }).refine((h) => h.abre < h.fecha, 'abre deve ser antes de fecha'))
    .max(50),
});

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

export const tarifa = tarifaBase.refine(regraFaixa, mensagemFaixa);

export const urlUpload = z.strictObject({ tipo: z.enum(['image/jpeg', 'image/png']) });
export const foto = z.strictObject({ caminho: z.string().max(200) });
