import { describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { agoraLocal } from '../src/lib/datas.js';
import { api, novoCpf, novoEmail } from './ajuda.js';

const cadastro = (extra = {}) => ({
  nome: 'Maria Teste',
  cpf: novoCpf(),
  data_nascimento: '1990-05-10',
  email: novoEmail(),
  telefone: '(63) 99999-0000',
  senha: 'senha-forte-123',
  aceite_termos: true,
  ...extra,
});

// "hoje" no fuso de Palmas, como a API calcula a idade; em UTC o teste falhava entre 21h e meia-noite
const menos = (anos, dias = 0) => agoraLocal().subtract(anos, 'year').add(dias, 'day').format('YYYY-MM-DD');

describe('cadastro de cliente', () => {
  it('cria a conta, registra o aceite dos termos e devolve o token', async () => {
    const corpo = cadastro({ whatsapp_optin: true });
    const res = await api().post('/api/v1/auth/cadastro').send(corpo);
    expect(res.status).toBe(201);
    expect(res.body.data.token).toBeTypeOf('string');
    const u = await prisma.usuario.findUnique({ where: { email: corpo.email } });
    expect(u).toMatchObject({ tipo: 'cliente', termos_versao: '2026-11', whatsapp_optin: true });
    expect(u.whatsapp_optin_em).toBeInstanceOf(Date);
    expect(u.senha_hash).not.toContain(corpo.senha);
  });

  it('recusa CPF inválido', async () => {
    const res = await api().post('/api/v1/auth/cadastro').send(cadastro({ cpf: '123.456.789-00' }));
    expect(res.status).toBe(422);
    expect(res.body.erro.codigo).toBe('dados_invalidos');
  });

  it('recusa menor de 18 anos (um dia antes do aniversário)', async () => {
    const res = await api().post('/api/v1/auth/cadastro').send(cadastro({ data_nascimento: menos(18, 1) }));
    expect(res.status).toBe(422);
  });

  it('aceita quem faz 18 anos hoje', async () => {
    const res = await api().post('/api/v1/auth/cadastro').send(cadastro({ data_nascimento: menos(18) }));
    expect(res.status).toBe(201);
  });

  it('recusa campos desconhecidos e campos que o servidor decide', async () => {
    const res = await api().post('/api/v1/auth/cadastro').send(cadastro({ tipo: 'admin' }));
    expect(res.status).toBe(422);
  });

  it('recusa e-mail repetido', async () => {
    const corpo = cadastro();
    await api().post('/api/v1/auth/cadastro').send(corpo);
    const res = await api().post('/api/v1/auth/cadastro').send({ ...corpo, cpf: novoCpf() });
    expect(res.status).toBe(409);
  });
});
