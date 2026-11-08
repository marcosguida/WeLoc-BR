import { describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { SENHA, api, bearer, empresa, espacoReservavel, membro, reservar, usuario } from './ajuda.js';

const encerrar = (e, corpo) => api().delete('/api/v1/empresa').set(bearer(e.gestor.token)).send(corpo);

describe('encerrar a conta da empresa', () => {
  it('confere senha e nome; com reserva futura, não encerra', async () => {
    const e = await empresa();
    const { nome_fantasia } = await prisma.empresa.findUnique({ where: { id: e.id }, select: { nome_fantasia: true } });
    expect((await encerrar(e, { senha: 'errada', confirmacao: nome_fantasia })).status).toBe(401);
    expect((await encerrar(e, { senha: SENHA, confirmacao: 'outro nome' })).status).toBe(422);

    const espaco = await espacoReservavel(e.id);
    const cliente = await usuario('cliente', { email_verificado_em: new Date() });
    expect((await reservar(cliente.token, espaco.id)).status).toBe(201);
    expect((await encerrar(e, { senha: SENHA, confirmacao: nome_fantasia })).body.erro.codigo).toBe('reservas_futuras');
  });

  it('apaga assinatura e cobranças, tira da vitrine e anonimiza os membros', async () => {
    const e = await empresa();
    const atendente = await membro(e.id, 'atendente');
    await espacoReservavel(e.id);
    await api().get('/api/v1/assinatura').set(bearer(e.gestor.token)); // gera fatura
    const { nome_fantasia } = await prisma.empresa.findUnique({ where: { id: e.id }, select: { nome_fantasia: true } });

    expect((await encerrar(e, { senha: SENHA, confirmacao: nome_fantasia })).status).toBe(204);
    expect(await prisma.assinatura_empresa.count({ where: { empresa_id: e.id } })).toBe(0);
    expect(await prisma.fatura_assinatura.count({ where: { assinatura: { empresa_id: e.id } } })).toBe(0);
    expect(await prisma.espaco.count({ where: { empresa_id: e.id, ativo: true } })).toBe(0);
    expect((await prisma.empresa.findUnique({ where: { id: e.id } })).status).toBe('encerrada');
    expect((await api().get('/api/v1/auth/eu').set(bearer(atendente.token))).status).toBe(401);
  });
});
