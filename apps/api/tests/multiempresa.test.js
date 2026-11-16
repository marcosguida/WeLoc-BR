import { beforeAll, describe, expect, it } from 'vitest';
import { api, bearer, categoria, empresa, espacoPublicavel, membro, usuario } from './ajuda.js';

let A, B, espacoB, cat;

beforeAll(async () => {
  cat = await categoria();
  A = await empresa({ planoNome: 'Profissional', limites: [8, 5] });
  B = await empresa({ planoNome: 'Profissional', limites: [8, 5] });
  espacoB = await espacoPublicavel(B.id);
});

const novoEspaco = (nome) => ({ nome, categoria_id: cat.id, capacidade: 10, endereco: 'Quadra 104 Sul, Palmas-TO', regiao: 'Plano Diretor Sul' });

describe('isolamento entre empresas (RN14 / RNF06)', () => {
  it('gestor de A recebe 404 ao ler, alterar ou excluir espaço de B', async () => {
    const h = bearer(A.gestor.token);
    expect((await api().get(`/api/v1/espacos/${espacoB.id}`).set(h)).status).toBe(404);
    expect((await api().patch(`/api/v1/espacos/${espacoB.id}`).set(h).send({ nome: 'Invadido' })).status).toBe(404);
    expect((await api().delete(`/api/v1/espacos/${espacoB.id}`).set(h)).status).toBe(404);
    expect((await api().post(`/api/v1/espacos/${espacoB.id}/tarifas`).set(h).send({ modalidade: 'diaria', dia_semana: 1, valor_centavos: 100 })).status).toBe(404);
  });

  it('gestor de A não cria bloqueio em espaço de B', async () => {
    const res = await api().post('/api/v1/bloqueios').set(bearer(A.gestor.token))
      .send({ espaco_id: espacoB.id, inicio: '2026-12-01T10:00:00-03:00', fim: '2026-12-01T12:00:00-03:00' });
    expect(res.status).toBe(404);
  });

  it('lista de A não contém espaços de B', async () => {
    const res = await api().get('/api/v1/espacos').set(bearer(A.gestor.token));
    expect(res.status).toBe(200);
    expect(res.body.data.map((e) => e.id)).not.toContain(espacoB.id);
  });

  it('empresa_id no corpo é recusado', async () => {
    const res = await api().post('/api/v1/espacos').set(bearer(A.gestor.token)).send({ ...novoEspaco('Com empresa'), empresa_id: B.id });
    expect(res.status).toBe(422);
  });
});

describe('perfil atendente', () => {
  it('não acessa rotas restritas ao gestor', async () => {
    const atendente = await membro(A.id, 'atendente');
    const h = bearer(atendente.token);
    expect((await api().post('/api/v1/espacos').set(h).send(novoEspaco('Do atendente'))).status).toBe(403);
    expect((await api().get('/api/v1/equipe').set(h)).status).toBe(403);
    expect((await api().patch('/api/v1/empresa').set(h).send({ nome_fantasia: 'Outra' })).status).toBe(403);
    expect((await api().get('/api/v1/politicas-cancelamento').set(h)).status).toBe(403);
    expect((await api().get('/api/v1/espacos').set(h)).status).toBe(200);
  });

  it('com espaços permitidos, não lê nem bloqueia os outros espaços da empresa', async () => {
    const [permitido, outro] = await Promise.all([espacoPublicavel(A.id), espacoPublicavel(A.id)]);
    const h = bearer((await membro(A.id, 'atendente', [permitido.id])).token);
    expect((await api().get(`/api/v1/espacos/${permitido.id}`).set(h)).status).toBe(200);
    expect((await api().get(`/api/v1/espacos/${outro.id}`).set(h)).status).toBe(404);
    const bloqueio = { espaco_id: outro.id, inicio: '2026-12-01T10:00:00-03:00', fim: '2026-12-01T12:00:00-03:00' };
    expect((await api().post('/api/v1/bloqueios').set(h).send(bloqueio)).status).toBe(404);
  });

  it('gestor não acessa a administração e cliente não acessa o painel', async () => {
    expect((await api().get('/api/v1/admin/empresas').set(bearer(A.gestor.token))).status).toBe(403);
    expect((await api().get('/api/v1/admin/planos').set(bearer(A.gestor.token))).status).toBe(403);
    const cliente = await usuario('cliente');
    expect((await api().get('/api/v1/espacos').set(bearer(cliente.token))).status).toBe(403);
  });
});

describe('limite do plano', () => {
  it('o 3º espaço ativo no plano Essencial é recusado', async () => {
    const E = await empresa({ planoNome: 'Essencial', limites: [2, 2] });
    const h = bearer(E.gestor.token);
    expect((await api().post('/api/v1/espacos').set(h).send(novoEspaco('Um'))).status).toBe(201);
    expect((await api().post('/api/v1/espacos').set(h).send(novoEspaco('Dois'))).status).toBe(201);
    const terceiro = await api().post('/api/v1/espacos').set(h).send(novoEspaco('Três'));
    expect(terceiro.status).toBe(403);
    expect(terceiro.body.erro.codigo).toBe('limite_plano');
  });

  it('duas criações simultâneas disputando a última vaga: só uma passa', async () => {
    const E = await empresa({ planoNome: 'Essencial', limites: [2, 2] });
    const h = bearer(E.gestor.token);
    await api().post('/api/v1/espacos').set(h).send(novoEspaco('Primeiro'));
    const respostas = await Promise.all(['Sala X', 'Sala Y', 'Sala Z'].map((n) => api().post('/api/v1/espacos').set(h).send(novoEspaco(n))));
    expect(respostas.filter((r) => r.status === 201)).toHaveLength(1);
  });

  it('empresa pendente não cadastra espaço', async () => {
    const P = await empresa({ status: 'pendente' });
    const res = await api().post('/api/v1/espacos').set(bearer(P.gestor.token)).send(novoEspaco('Pendente'));
    expect(res.status).toBe(403);
    expect(res.body.erro.codigo).toBe('empresa_nao_aprovada');
  });
});
