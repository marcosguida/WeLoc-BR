import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { api, bearer, empresa, espacoPublicavel, plano, usuario } from './ajuda.js';

let aprovado, pendente, suspenso;

const idsNaVitrine = async (query = '') => {
  const res = await api().get(`/api/v1/publico/espacos?limite=50${query}`);
  expect(res.status).toBe(200);
  return res.body.data.map((e) => e.id);
};

beforeAll(async () => {
  aprovado = await espacoPublicavel((await empresa()).id, { regiao: 'Vitrine Teste' });
  pendente = await espacoPublicavel((await empresa({ status: 'pendente' })).id, { regiao: 'Vitrine Teste' });
  suspenso = await espacoPublicavel((await empresa({ status: 'suspensa' })).id, { regiao: 'Vitrine Teste' });
});

describe('vitrine pública (RN09)', () => {
  it('mostra só espaços de empresas aprovadas', async () => {
    const ids = await idsNaVitrine('&regiao=Vitrine%20Teste');
    expect(ids).toContain(aprovado.id);
    expect(ids).not.toContain(pendente.id);
    expect(ids).not.toContain(suspenso.id);
  });

  it('detalhe de espaço de empresa pendente responde 404', async () => {
    expect((await api().get(`/api/v1/publico/espacos/${pendente.id}`)).status).toBe(404);
    expect((await api().get(`/api/v1/publico/espacos/${aprovado.id}`)).status).toBe(200);
  });

  it('espaço sem tarifa não aparece', async () => {
    const e = await empresa();
    const semTarifa = await espacoPublicavel(e.id, { regiao: 'Vitrine Teste' });
    await prisma.tarifa.deleteMany({ where: { espaco_id: semTarifa.id } });
    expect(await idsNaVitrine('&regiao=Vitrine%20Teste')).not.toContain(semTarifa.id);
  });

  it('empresa suspensa pelo admin some da vitrine na hora', async () => {
    const e = await empresa();
    const espaco = await espacoPublicavel(e.id, { regiao: 'Vitrine Teste' });
    expect(await idsNaVitrine('&regiao=Vitrine%20Teste')).toContain(espaco.id);
    const admin = await usuario('admin', { cpf: null });
    const res = await api().patch(`/api/v1/admin/empresas/${e.id}`).set(bearer(admin.token)).send({ status: 'suspensa' });
    expect(res.status).toBe(200);
    expect(await idsNaVitrine('&regiao=Vitrine%20Teste')).not.toContain(espaco.id);
  });

  it('aprovação pelo admin cria teste de 14 dias e publica', async () => {
    const p = await plano('Essencial', 2, 2);
    const e = await empresa({ status: 'pendente' });
    const espaco = await espacoPublicavel(e.id, { regiao: 'Vitrine Teste' });
    const admin = await usuario('admin', { cpf: null });
    const lista = await api().get('/api/v1/admin/planos').set(bearer(admin.token));
    expect(lista.body.data.map((x) => x.id)).toContain(p.id);
    const res = await api().patch(`/api/v1/admin/empresas/${e.id}`).set(bearer(admin.token)).send({ status: 'aprovada', plano_id: p.id });
    expect(res.status).toBe(200);
    expect(res.body.data.assinatura.status).toBe('em_teste');
    const registro = await prisma.empresa.findUnique({ where: { id: e.id }, select: { status_alterado_por: true } });
    expect(registro.status_alterado_por).toBe(admin.id);
    expect(await idsNaVitrine('&regiao=Vitrine%20Teste')).toContain(espaco.id);
  });

  it('com data e horário, esconde espaço bloqueado no período', async () => {
    const e = await empresa();
    const espaco = await espacoPublicavel(e.id, { regiao: 'Vitrine Bloqueio' });
    await prisma.bloqueio.create({ data: { espaco_id: espaco.id, inicio: new Date('2026-12-07T13:00:00Z'), fim: new Date('2026-12-07T15:00:00Z') } });
    // 2026-12-07 10:00–11:00 em Palmas = 13:00–14:00 UTC
    expect(await idsNaVitrine('&regiao=Vitrine%20Bloqueio&data=2026-12-07&inicio=10:00&fim=11:00')).not.toContain(espaco.id);
    expect(await idsNaVitrine('&regiao=Vitrine%20Bloqueio&data=2026-12-07&inicio=15:00&fim=16:00')).toContain(espaco.id);
  });
});
