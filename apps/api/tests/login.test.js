import { describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import { prisma } from '../src/lib/prisma.js';
import { SENHA, api, bearer, novoEmail, usuario } from './ajuda.js';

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
