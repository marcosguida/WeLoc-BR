// Dados fictícios de Palmas-TO. Idempotente: pode rodar várias vezes sem duplicar.
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma.js';
import { horaParaDate } from '../src/lib/datas.js';

const { ADMIN_EMAIL, ADMIN_SENHA, SEED_SENHA } = process.env;
if (!ADMIN_EMAIL || !ADMIN_SENHA || !SEED_SENHA) throw new Error('Defina ADMIN_EMAIL, ADMIN_SENHA e SEED_SENHA no .env');

const agora = new Date();
const TERMOS = '2026-11';

const categorias = [
  ['Salão de festas', 'festa'], ['Quadra esportiva', 'quadra'], ['Sala de coworking', 'coworking'], ['Sala de reunião', 'reuniao'],
  ['Auditório', 'auditorio'], ['Estúdio', 'estudio'], ['Área de lazer', 'lazer'], ['Outro', 'outro'],
];

const planos = [
  { nome: 'Essencial', preco_mensal_centavos: 4900, comissao_percentual: 8, limite_espacos: 2, limite_membros: 2, recursos: { recorrencia: false, indicadores: false, whatsapp: false } },
  { nome: 'Profissional', preco_mensal_centavos: 11900, comissao_percentual: 5, limite_espacos: 8, limite_membros: 5, recursos: { recorrencia: true, indicadores: true, whatsapp: true } },
  { nome: 'Rede', preco_mensal_centavos: 24900, comissao_percentual: 3, limite_espacos: null, limite_membros: null, recursos: { recorrencia: true, indicadores: true, whatsapp: true } },
];

const politicaPadrao = {
  nome: 'Padrão',
  faixas: [{ dias_antecedencia: 7, percentual_reembolso: 100 }, { dias_antecedencia: 2, percentual_reembolso: 50 }, { dias_antecedencia: 0, percentual_reembolso: 0 }],
  sinal_reembolsavel: true,
};

const todosOsDias = [0, 1, 2, 3, 4, 5, 6];
const porHora = (dias, faixas) => dias.flatMap((d) => faixas.map(([inicio, fim, valor]) => ({ modalidade: 'hora', dia_semana: d, inicio, fim, valor_centavos: valor })));

const empresas = [
  {
    cnpj: '10230450000124', razao_social: 'Arena Palmas Esportes Ltda', nome_fantasia: 'Arena Palmas', email: 'contato@arenapalmas.exemplo',
    whatsapp: '5563991110001', endereco: 'Quadra 104 Sul, Av. LO-1, Plano Diretor Sul, Palmas-TO', cep: '77020020', plano: 'Profissional',
    gestor: { nome: 'Carlos Menezes', cpf: '11144477735', email: 'gestor@arenapalmas.exemplo', telefone: '5563991110002' },
    espacos: [
      {
        nome: 'Quadra Society 104 Sul', categoria: 'Quadra esportiva', capacidade: 14, regiao: 'Plano Diretor Sul',
        endereco: 'Quadra 104 Sul, Av. LO-1, Palmas-TO', latitude: -10.1849, longitude: -48.3336, duracao_minima: 60, intervalo_preparo: 10,
        comodidades: ['Vestiário', 'Iluminação', 'Estacionamento'], sinal_percentual: 50,
        horarios: todosOsDias.map((d) => ({ dia_semana: d, abre: '07:00', fecha: '23:00' })),
        // RF05: R$ 80/h até 18h e R$ 120/h depois
        tarifas: porHora(todosOsDias, [['07:00', '18:00', 8000], ['18:00', '23:00', 12000]]),
        fotos: ['seed/quadra-society-104-sul.jpg'],
      },
      {
        nome: 'Quadra de Areia Taquaralto', categoria: 'Quadra esportiva', capacidade: 8, regiao: 'Taquaralto',
        endereco: 'Av. Tocantins, Taquaralto, Palmas-TO', latitude: -10.3283, longitude: -48.2930, duracao_minima: 60, intervalo_preparo: 0,
        comodidades: ['Iluminação', 'Bebedouro'], sinal_percentual: 30,
        horarios: todosOsDias.map((d) => ({ dia_semana: d, abre: '06:00', fecha: '22:00' })),
        tarifas: porHora(todosOsDias, [['06:00', '17:00', 5000], ['17:00', '22:00', 7000]]),
        fotos: ['seed/quadra-areia-taquaralto.jpg'],
      },
    ],
  },
  {
    cnpj: '20340560000100', razao_social: 'Celebrar Eventos e Espaços Ltda', nome_fantasia: 'Espaço Celebrar', email: 'contato@celebrar.exemplo',
    whatsapp: '5563992220001', endereco: 'Quadra 406 Norte, Plano Diretor Norte, Palmas-TO', cep: '77006406', plano: 'Essencial',
    gestor: { nome: 'Juliana Rocha', cpf: '22255588846', email: 'gestor@celebrar.exemplo', telefone: '5563992220002' },
    espacos: [
      {
        nome: 'Salão Jardim 406 Norte', categoria: 'Salão de festas', capacidade: 120, regiao: 'Plano Diretor Norte',
        endereco: 'Quadra 406 Norte, Alameda 12, Palmas-TO', latitude: -10.1625, longitude: -48.3178, duracao_minima: 240, intervalo_preparo: 120,
        comodidades: ['Cozinha', 'Ar-condicionado', 'Som', 'Estacionamento'], sinal_percentual: 30, taxa_limpeza_centavos: 25000, exige_aprovacao: true,
        horarios: [5, 6, 0].map((d) => ({ dia_semana: d, abre: '08:00', fecha: '23:59' })),
        tarifas: [5, 6, 0].map((d) => ({ modalidade: 'diaria', dia_semana: d, inicio: null, fim: null, valor_centavos: d === 6 ? 180000 : 150000 })),
        fotos: ['seed/salao-jardim-406-norte.jpg'],
      },
      {
        nome: 'Sala de Reunião Orla 14', categoria: 'Sala de reunião', capacidade: 10, regiao: 'Orla da Graciosa',
        endereco: 'Av. Parque, Orla da Graciosa, Palmas-TO', latitude: -10.1953, longitude: -48.3611, duracao_minima: 60, intervalo_preparo: 15,
        comodidades: ['Wi-Fi', 'Projetor', 'Ar-condicionado', 'Café'], sinal_percentual: 100,
        horarios: [1, 2, 3, 4, 5].map((d) => ({ dia_semana: d, abre: '08:00', fecha: '18:00' })),
        tarifas: [
          ...porHora([1, 2, 3, 4, 5], [['08:00', '18:00', 6000]]),
          ...[1, 2, 3, 4, 5].flatMap((d) => [
            { modalidade: 'periodo', dia_semana: d, inicio: '08:00', fim: '12:00', valor_centavos: 20000 },
            { modalidade: 'periodo', dia_semana: d, inicio: '13:00', fim: '18:00', valor_centavos: 24000 },
          ]),
        ],
        fotos: ['seed/sala-reuniao-orla-14.jpg'],
      },
    ],
  },
];

const clientes = [
  { nome: 'Ana Paula Souza', cpf: '12345678909', data_nascimento: '1995-04-12', email: 'ana@cliente.exemplo', telefone: '5563993330001', whatsapp_optin: true },
  { nome: 'Bruno Lima', cpf: '98765432100', data_nascimento: '1988-09-30', email: 'bruno@cliente.exemplo', telefone: '5563993330002', whatsapp_optin: false },
];

async function usuario({ email, ...dados }, senha) {
  const senha_hash = await bcrypt.hash(senha, 10);
  return prisma.usuario.upsert({
    where: { email },
    update: {},
    create: { email, senha_hash, termos_versao: TERMOS, termos_aceitos_em: agora, email_verificado_em: agora, ...dados },
    select: { id: true },
  });
}

async function main() {
  for (const [nome, icone] of categorias) await prisma.categoria.upsert({ where: { nome }, update: { icone }, create: { nome, icone } });
  for (const p of planos) await prisma.plano.upsert({ where: { nome: p.nome }, update: p, create: p });

  await usuario({ email: ADMIN_EMAIL.toLowerCase(), nome: 'Administração WeLoc', tipo: 'admin' }, ADMIN_SENHA);

  for (const c of clientes) {
    await usuario({ ...c, data_nascimento: new Date(c.data_nascimento), tipo: 'cliente', whatsapp_optin_em: c.whatsapp_optin ? agora : null }, SEED_SENHA);
  }

  const idCategoria = Object.fromEntries((await prisma.categoria.findMany({ select: { id: true, nome: true } })).map((c) => [c.nome, c.id]));
  const idPlano = Object.fromEntries((await prisma.plano.findMany({ select: { id: true, nome: true } })).map((p) => [p.nome, p.id]));

  for (const { gestor, espacos, plano, ...dadosEmpresa } of empresas) {
    const empresa = await prisma.empresa.upsert({
      where: { cnpj: dadosEmpresa.cnpj },
      update: {},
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
      // filhos do seed são recriados para refletir sempre a definição acima
      await prisma.$transaction([
        prisma.horario_funcionamento.deleteMany({ where: { espaco_id: espaco.id } }),
        prisma.tarifa.deleteMany({ where: { espaco_id: espaco.id } }),
        prisma.espaco_foto.deleteMany({ where: { espaco_id: espaco.id, caminho: { startsWith: 'seed/' } } }),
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

  const contagem = await Promise.all(['categoria', 'plano', 'usuario', 'empresa', 'espaco', 'tarifa'].map(async (m) => `${m}=${await prisma[m].count()}`));
  console.log('Seed concluído:', contagem.join(' '));
}

await main();
await prisma.$disconnect();
