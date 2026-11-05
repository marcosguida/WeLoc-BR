import { describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { SENHA, api, bearer, usuario } from './ajuda.js';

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
