import { describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import { prisma } from '../src/lib/prisma.js';
import { emitirToken } from '../src/lib/tokens.js';
import { SENHA, api, bearer, novoCpf, novoEmail, usuario } from './ajuda.js';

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

const menos = (anos, dias = 0) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - anos);
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
};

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

describe('login', () => {
  it('responde igual para e-mail inexistente e senha errada', async () => {
    const u = await usuario('cliente');
    const a = await api().post('/api/v1/auth/login').send({ email: novoEmail(), senha: SENHA });
    const b = await api().post('/api/v1/auth/login').send({ email: u.email, senha: 'errada' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body).toEqual(b.body);
  });

  it('bloqueia após 5 tentativas erradas, mesmo com a senha certa depois', async () => {
    const u = await usuario('cliente');
    for (let i = 0; i < 5; i++) await api().post('/api/v1/auth/login').send({ email: u.email, senha: 'errada' });
    const res = await api().post('/api/v1/auth/login').send({ email: u.email, senha: SENHA });
    expect(res.status).toBe(401);
    const { bloqueado_ate } = await prisma.usuario.findUnique({ where: { id: u.id } });
    expect(bloqueado_ate.getTime()).toBeGreaterThan(Date.now());
  });

  it('entra com a senha certa', async () => {
    const u = await usuario('cliente');
    const res = await api().post('/api/v1/auth/login').send({ email: u.email, senha: SENHA });
    expect(res.status).toBe(200);
    const eu = await api().get('/api/v1/auth/eu').set(bearer(res.body.data.token));
    expect(eu.body.data).toMatchObject({ id: u.id, perfil: 'cliente' });
  });
});

describe('sessão JWT', () => {
  it('recusa token expirado', async () => {
    const u = await usuario('cliente');
    const expirado = jwt.sign({ exp: Math.floor(Date.now() / 1000) - 10 }, process.env.JWT_SEGREDO, { subject: u.id });
    const res = await api().get('/api/v1/auth/eu').set(bearer(expirado));
    expect(res.status).toBe(401);
  });

  it('recusa token assinado com outro segredo', async () => {
    const u = await usuario('cliente');
    const falso = jwt.sign({}, 'x'.repeat(40), { subject: u.id, expiresIn: '1h' });
    expect((await api().get('/api/v1/auth/eu').set(bearer(falso))).status).toBe(401);
  });
});

describe('redefinição de senha', () => {
  it('esqueci-senha responde sucesso mesmo para e-mail inexistente', async () => {
    const res = await api().post('/api/v1/auth/esqueci-senha').send({ email: novoEmail() });
    expect(res.status).toBe(204);
  });

  it('token de redefinição é de uso único', async () => {
    const u = await usuario('cliente');
    const token = await emitirToken(prisma, 'redefinicao_senha', { usuario_id: u.id });
    const primeiro = await api().post('/api/v1/auth/redefinir-senha').send({ token, nova_senha: 'nova-senha-123' });
    const segundo = await api().post('/api/v1/auth/redefinir-senha').send({ token, nova_senha: 'outra-senha-123' });
    expect(primeiro.status).toBe(204);
    expect(segundo.status).toBe(422);
    const login = await api().post('/api/v1/auth/login').send({ email: u.email, senha: 'nova-senha-123' });
    expect(login.status).toBe(200);
  });
});

describe('LGPD', () => {
  it('exclusão anonimiza a conta e impede novo login', async () => {
    const u = await usuario('cliente');
    const res = await api().delete('/api/v1/eu').set(bearer(u.token)).send({ senha: SENHA });
    expect(res.status).toBe(204);
    const anon = await prisma.usuario.findUnique({ where: { id: u.id } });
    expect(anon).toMatchObject({ cpf: null, telefone: null, nome: 'Usuário excluído' });
    expect(anon.email).not.toBe(u.email);
    expect(anon.excluido_em).toBeInstanceOf(Date);
    expect((await api().get('/api/v1/auth/eu').set(bearer(u.token))).status).toBe(401);
  });
});
