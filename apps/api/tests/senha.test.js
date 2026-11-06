import { describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { emitirToken } from '../src/lib/tokens.js';
import { api, novoEmail, usuario } from './ajuda.js';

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
