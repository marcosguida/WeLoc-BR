// Grava os dados de seed-dados.js. Idempotente: pode rodar várias vezes sem duplicar.
import bcrypt from 'bcryptjs';
import { createHash } from 'node:crypto';
import { prisma } from '../src/lib/prisma.js';
import { horaParaDate } from '../src/lib/datas.js';
import { categorias, clientes, empresas, planos, politicaPadrao, regioesBuscadas } from './seed-dados.js';

const { ADMIN_EMAIL, ADMIN_SENHA, SEED_SENHA } = process.env;
if (!ADMIN_EMAIL || !ADMIN_SENHA || !SEED_SENHA) throw new Error('Defina ADMIN_EMAIL, ADMIN_SENHA e SEED_SENHA no .env');

const agora = new Date();
const TERMOS = '2026-11';

async function usuario({ email, ...dados }, senha) {
  const senha_hash = await bcrypt.hash(senha, 10);
  return prisma.usuario.upsert({
    where: { email },
    update: {},
    create: { email, senha_hash, termos_versao: TERMOS, termos_aceitos_em: agora, email_verificado_em: agora, ...dados },
    select: { id: true },
  });
}

// id derivado do índice: rodar o seed de novo não duplica os eventos (skipDuplicates)
const idFixo = (n) => createHash('sha256').update(`seed-evento-${n}`).digest('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12}).*/, '$1-$2-$3-$4-$5');

/** 30 dias de uso fictício (logins, buscas, visitas), mais à noite e no fim de semana, com sorteio de semente fixa. */
async function eventosDeUso(clienteIds, espacoIds) {
  let semente = 42;
  const sorteio = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  const escolher = (lista) => lista[Math.floor(sorteio() * lista.length)];
  const regioes = regioesBuscadas.flatMap(([regiao, peso]) => Array(peso).fill(regiao));
  const data = [];
  for (let d = 29; d >= 0; d--) {
    const dia = new Date(agora.getTime() - d * 864e5);
    const fimDeSemana = [0, 6].includes(dia.getDay());
    for (let i = 0; i < (fimDeSemana ? 14 : 8); i++) {
      const hora = 8 + Math.floor(sorteio() ** 0.6 * 15); // concentra perto das 20h
      const criado_em = new Date(Date.UTC(dia.getUTCFullYear(), dia.getUTCMonth(), dia.getUTCDate(), hora + 3, Math.floor(sorteio() * 60))); // +3 = UTC de Palmas
      if (criado_em > agora) continue;
      const tipo = escolher(['busca', 'busca', 'visita_espaco', 'visita_espaco', 'visita_espaco', 'login']);
      data.push({
        id: idFixo(data.length), tipo, criado_em,
        ...(tipo === 'busca' && { regiao: escolher(regioes) }),
        ...(tipo === 'visita_espaco' && { espaco_id: escolher(espacoIds) }),
        ...(tipo === 'login' && { usuario_id: escolher(clienteIds) }),
      });
    }
  }
  await prisma.evento_uso.createMany({ data, skipDuplicates: true });
}

async function main() {
  for (const [nome, icone] of categorias) await prisma.categoria.upsert({ where: { nome }, update: { icone }, create: { nome, icone } });
  for (const p of planos) await prisma.plano.upsert({ where: { nome: p.nome }, update: p, create: p });

  await usuario({ email: ADMIN_EMAIL.toLowerCase(), nome: 'Administração WeLoc', tipo: 'admin' }, ADMIN_SENHA);

  const clienteIds = [];
  for (const c of clientes) {
    clienteIds.push((await usuario({ ...c, data_nascimento: new Date(c.data_nascimento), tipo: 'cliente', whatsapp_optin_em: c.whatsapp_optin ? agora : null }, SEED_SENHA)).id);
  }
  const espacoIds = [];

  const idCategoria = Object.fromEntries((await prisma.categoria.findMany({ select: { id: true, nome: true } })).map((c) => [c.nome, c.id]));
  const idPlano = Object.fromEntries((await prisma.plano.findMany({ select: { id: true, nome: true } })).map((p) => [p.nome, p.id]));

  for (const { gestor, espacos, plano, ...dadosEmpresa } of empresas) {
    const empresa = await prisma.empresa.upsert({
      where: { cnpj: dadosEmpresa.cnpj },
      // o Cliente Fiel de exemplo é reaplicado a cada seed; empresa sem exemplo mantém o que o gestor escolheu
      update: dadosEmpresa.fidelidade_percentual ? { fidelidade_percentual: dadosEmpresa.fidelidade_percentual, fidelidade_minimo: dadosEmpresa.fidelidade_minimo } : {},
      create: { ...dadosEmpresa, status: 'aprovada', aprovada_em: agora, status_alterado_em: agora },
      select: { id: true },
    });
    await prisma.assinatura_empresa.upsert({
      where: { empresa_id: empresa.id },
      update: {},
      create: { empresa_id: empresa.id, plano_id: idPlano[plano], status: 'ativa', proximo_vencimento: new Date(agora.getTime() + 30 * 864e5) },
    });
    const g = await usuario({ ...gestor, tipo: 'membro' }, SEED_SENHA);
    await prisma.membro_empresa.upsert({ where: { usuario_id: g.id }, update: {}, create: { usuario_id: g.id, empresa_id: empresa.id, perfil: 'gestor' } });
    const politica = await prisma.politica_cancelamento.upsert({
      where: { empresa_id_nome: { empresa_id: empresa.id, nome: politicaPadrao.nome } },
      update: {},
      create: { ...politicaPadrao, empresa_id: empresa.id },
      select: { id: true },
    });

    for (const { categoria, horarios, tarifas, fotos, ...e } of espacos) {
      const espaco = await prisma.espaco.upsert({
        where: { empresa_id_nome: { empresa_id: empresa.id, nome: e.nome } },
        update: {},
        create: { ...e, empresa_id: empresa.id, categoria_id: idCategoria[categoria], politica_id: politica.id },
        select: { id: true },
      });
      espacoIds.push(espaco.id);
      // filhos do seed são recriados para refletir sempre a definição acima
      await prisma.$transaction([
        prisma.horario_funcionamento.deleteMany({ where: { espaco_id: espaco.id } }),
        prisma.tarifa.deleteMany({ where: { espaco_id: espaco.id } }),
        prisma.espaco_foto.deleteMany({ where: { espaco_id: espaco.id, OR: [{ caminho: { startsWith: 'seed/' } }, { caminho: { startsWith: '/fotos/' } }] } }),
        prisma.horario_funcionamento.createMany({
          data: horarios.map((h) => ({ espaco_id: espaco.id, dia_semana: h.dia_semana, abre: horaParaDate(h.abre), fecha: horaParaDate(h.fecha) })),
        }),
        prisma.tarifa.createMany({
          data: tarifas.map((t) => ({ ...t, espaco_id: espaco.id, inicio: t.inicio && horaParaDate(t.inicio), fim: t.fim && horaParaDate(t.fim) })),
        }),
        prisma.espaco_foto.createMany({ data: fotos.map((caminho, ordem) => ({ espaco_id: espaco.id, caminho, ordem })) }),
      ]);
    }
  }

  await eventosDeUso(clienteIds, espacoIds);

  const contagem = await Promise.all(['categoria', 'plano', 'usuario', 'empresa', 'espaco', 'tarifa', 'evento_uso'].map(async (m) => `${m}=${await prisma[m].count()}`));
  console.log('Seed concluído:', contagem.join(' '));
}

await main();
await prisma.$disconnect();
