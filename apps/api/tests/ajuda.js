import { randomInt, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import app from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { assinar } from '../src/lib/autenticar.js';
import { cnpjValido, cpfValido } from '../src/lib/documentos.js';
import { agoraLocal, horaParaDate } from '../src/lib/datas.js';

export const api = () => request(app);
export const bearer = (token) => ({ authorization: `Bearer ${token}` });
export const SENHA = 'senha-de-teste-123';
const HASH = bcrypt.hashSync(SENHA, 4);

const comDv = (base, valido) => {
  for (let i = 0; i < 100; i++) {
    const s = base + String(i).padStart(2, '0');
    if (valido(s)) return s;
  }
};
const digitos = (n) => Array.from({ length: n }, () => randomInt(10)).join('');
export const novoCpf = () => comDv(digitos(9), cpfValido);
export const novoCnpj = () => comDv(digitos(8) + '0001', cnpjValido);
export const novoEmail = () => `teste-${randomUUID()}@weloc.exemplo`;

export const plano = (nome, limite_espacos, limite_membros) =>
  prisma.plano.upsert({
    where: { nome },
    update: {},
    create: { nome, preco_mensal_centavos: 4900, comissao_percentual: 8, limite_espacos, limite_membros },
  });

export const categoria = () => prisma.categoria.upsert({ where: { nome: 'Quadra esportiva' }, update: {}, create: { nome: 'Quadra esportiva' } });

export async function usuario(tipo, extra = {}) {
  const u = await prisma.usuario.create({
    data: { nome: 'Pessoa Teste', email: novoEmail(), cpf: novoCpf(), senha_hash: HASH, tipo, ...extra },
    select: { id: true, email: true },
  });
  return { ...u, token: assinar(u.id, HASH) };
}

/** Empresa com gestor; status 'aprovada' ganha assinatura em teste no plano indicado. */
export async function empresa({ status = 'aprovada', planoNome = 'Essencial', limites = [2, 2] } = {}) {
  const p = await plano(planoNome, ...limites);
  const e = await prisma.empresa.create({
    data: {
      cnpj: novoCnpj(), razao_social: 'Empresa Teste Ltda', nome_fantasia: `Empresa ${randomUUID().slice(0, 8)}`, email: novoEmail(),
      whatsapp: '5563990000000', endereco: 'Quadra 104 Sul, Palmas-TO', cep: '77020020', status,
      ...(status !== 'pendente' && { assinatura: { create: { plano_id: p.id, status: 'em_teste', teste_ate: new Date(Date.now() + 14 * 864e5) } } }),
    },
    select: { id: true },
  });
  const gestor = await membro(e.id, 'gestor');
  return { id: e.id, gestor };
}

export async function membro(empresaId, perfil, espacos_permitidos = []) {
  const u = await usuario('membro', { membro: { create: { empresa_id: empresaId, perfil, espacos_permitidos } } });
  return u;
}

/** Espaço com foto, horário (todos os dias 08–22) e tarifa: entra na vitrine se a empresa estiver em dia. `extra` sobrescreve qualquer campo. */
export async function espacoPublicavel(empresaId, extra = {}) {
  const cat = await categoria();
  return prisma.espaco.create({
    data: {
      empresa_id: empresaId, categoria_id: cat.id, nome: `Espaço ${randomUUID().slice(0, 8)}`, capacidade: 20,
      endereco: 'Quadra 104 Sul, Palmas-TO', regiao: 'Plano Diretor Sul',
      fotos: { create: { caminho: `${empresaId}/teste/${randomUUID()}.jpg` } },
      horarios: { create: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ dia_semana: d, abre: horaParaDate('08:00'), fecha: horaParaDate('22:00') })) },
      tarifas: { create: { modalidade: 'hora', dia_semana: 1, inicio: horaParaDate('08:00'), fim: horaParaDate('22:00'), valor_centavos: 8000 } },
      ...extra,
    },
    select: { id: true },
  });
}

// Motor de reservas: daqui a 7 dias, num espaço com R$ 80/h até 18h e R$ 120/h depois, todos os dias.
export const dataReserva = agoraLocal().add(7, 'day').format('YYYY-MM-DD');
export const faixa = (modalidade, inicio, fim, valor_centavos) =>
  [0, 1, 2, 3, 4, 5, 6].map((dia_semana) => ({ modalidade, dia_semana, inicio: inicio && horaParaDate(inicio), fim: fim && horaParaDate(fim), valor_centavos }));
const porHora = [...faixa('hora', '08:00', '18:00', 8000), ...faixa('hora', '18:00', '22:00', 12000)];

/** Limpeza de R$ 10, sinal de 50% e 30 min de preparo. */
export const espacoReservavel = (empresaId, extra = {}) =>
  espacoPublicavel(empresaId, { taxa_limpeza_centavos: 1000, sinal_percentual: 50, intervalo_preparo: 30, tarifas: { create: porHora }, ...extra });

export const reservar = (token, espaco_id, corpo = {}) =>
  api().post('/api/v1/reservas').set(bearer(token))
    .send({ espaco_id, data: dataReserva, inicio: '17:00', fim: '19:00', convidados: 10, aceite_regras: true, ...corpo });
