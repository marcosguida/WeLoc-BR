// Dados fictícios de Palmas-TO usados pelo seed.
export const categorias = [
  ['Salão de festas', 'festa'], ['Quadra esportiva', 'quadra'], ['Sala de coworking', 'coworking'], ['Sala de reunião', 'reuniao'],
  ['Auditório', 'auditorio'], ['Estúdio', 'estudio'], ['Área de lazer', 'lazer'], ['Outro', 'outro'],
];

export const planos = [
  { nome: 'Essencial', preco_mensal_centavos: 4900, comissao_percentual: 8, limite_espacos: 2, limite_membros: 2, recursos: { recorrencia: false, indicadores: false, whatsapp: false } },
  { nome: 'Profissional', preco_mensal_centavos: 11900, comissao_percentual: 5, limite_espacos: 8, limite_membros: 5, recursos: { recorrencia: true, indicadores: true, whatsapp: true } },
  { nome: 'Rede', preco_mensal_centavos: 24900, comissao_percentual: 3, limite_espacos: null, limite_membros: null, recursos: { recorrencia: true, indicadores: true, whatsapp: true } },
];

export const politicaPadrao = {
  nome: 'Padrão',
  faixas: [{ dias_antecedencia: 7, percentual_reembolso: 100 }, { dias_antecedencia: 2, percentual_reembolso: 50 }, { dias_antecedencia: 0, percentual_reembolso: 0 }],
  sinal_reembolsavel: true,
};

const todosOsDias = [0, 1, 2, 3, 4, 5, 6];
const porHora = (dias, faixas) => dias.flatMap((d) => faixas.map(([inicio, fim, valor]) => ({ modalidade: 'hora', dia_semana: d, inicio, fim, valor_centavos: valor })));

export const empresas = [
  {
    cnpj: '10230450000124', razao_social: 'Arena Palmas Esportes Ltda', nome_fantasia: 'Arena Palmas', email: 'contato@arenapalmas.exemplo',
    whatsapp: '5563991110001', endereco: 'Quadra 104 Sul, Av. LO-1, Plano Diretor Sul, Palmas-TO', cep: '77020020', plano: 'Profissional',
    fidelidade_percentual: 10, fidelidade_minimo: 3,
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
  // Locais reais de Palmas (pesquisa de nov/2026). Endereços públicos; contatos, documentos e gestores são fictícios
  // e os valores são estimativas de mercado, não tabela oficial dos locais. As fotos são as do site (apps/web/public/fotos).
  {
    cnpj: '30450670000170', razao_social: 'Colégio Militar do Estado do Tocantins Unidade II', nome_fantasia: 'Colégio Militar Unidade II',
    email: 'contato@cmto2.exemplo', whatsapp: '5563994440001', endereco: 'Quadra 206 Norte, Plano Diretor Norte, Palmas-TO', cep: '77006206', plano: 'Essencial',
    gestor: { nome: 'Marcos Andrade', cpf: '33366699957', email: 'gestor@cmto2.exemplo', telefone: '5563994440002' },
    espacos: [
      {
        nome: 'Quadra Poliesportiva Coberta CMTO II', categoria: 'Quadra esportiva', capacidade: 20, regiao: 'Plano Diretor Norte',
        descricao: 'Quadra coberta da Unidade Senador Antônio Luiz Maya, liberada fora do horário de aulas para futsal, vôlei e basquete.',
        endereco: 'Quadra 206 Norte, Palmas-TO', latitude: -10.1752, longitude: -48.3247, duracao_minima: 60, intervalo_preparo: 0,
        comodidades: ['Cobertura', 'Iluminação', 'Banheiros', 'Arquibancada'], sinal_percentual: 50, exige_aprovacao: true,
        horarios: [
          ...[1, 2, 3, 4, 5].map((d) => ({ dia_semana: d, abre: '18:30', fecha: '22:00' })),
          ...[6, 0].map((d) => ({ dia_semana: d, abre: '08:00', fecha: '18:00' })),
        ],
        tarifas: [...porHora([1, 2, 3, 4, 5], [['18:30', '22:00', 9000]]), ...porHora([6, 0], [['08:00', '18:00', 8000]])],
        fotos: ['/fotos/quadra.jpg'],
      },
    ],
  },
  {
    cnpj: '40560780000149', razao_social: 'Escola Flamengo Palmas Ltda', nome_fantasia: 'Escola Flamengo Palmas', email: 'contato@flamengopalmas.exemplo',
    whatsapp: '5563994440011', endereco: 'Quadra 212 Sul, Plano Diretor Sul, Palmas-TO', cep: '77020212', plano: 'Essencial',
    gestor: { nome: 'Renata Prado', cpf: '44477700083', email: 'gestor@flamengopalmas.exemplo', telefone: '5563994440012' },
    espacos: [
      {
        nome: 'Campo Society Escola Flamengo 212 Sul', categoria: 'Quadra esportiva', capacidade: 14, regiao: 'Plano Diretor Sul',
        descricao: 'Campo de grama sintética da unidade Centro 212. Os horários fora dos treinos ficam abertos para o racha.',
        endereco: 'Quadra 212 Sul, Palmas-TO', latitude: -10.2005, longitude: -48.3225, duracao_minima: 60, intervalo_preparo: 10,
        comodidades: ['Grama sintética', 'Iluminação', 'Vestiário', 'Estacionamento'], sinal_percentual: 50,
        horarios: todosOsDias.map((d) => ({ dia_semana: d, abre: '07:00', fecha: '23:00' })),
        tarifas: porHora(todosOsDias, [['07:00', '18:00', 12000], ['18:00', '23:00', 16000]]),
        fotos: ['/fotos/futsal.jpg'],
      },
    ],
  },
  {
    cnpj: '50670890000117', razao_social: 'Guerreirinhos Escola de Futebol Ltda', nome_fantasia: 'Escolinha do Fluminense', email: 'contato@fluminensepalmas.exemplo',
    whatsapp: '5563994440021', endereco: 'Quadra 604 Sul, Av. NS-02, Plano Diretor Sul, Palmas-TO', cep: '77022604', plano: 'Essencial',
    gestor: { nome: 'Paulo Henrique Dias', cpf: '55588811194', email: 'gestor@fluminensepalmas.exemplo', telefone: '5563994440022' },
    espacos: [
      {
        nome: 'Campo Society Fluminense 604 Sul', categoria: 'Quadra esportiva', capacidade: 14, regiao: 'Plano Diretor Sul',
        descricao: 'Campo society da Escolinha do Fluminense (Guerreirinhos), sede da Copa Palmas de Futebol Society.',
        endereco: 'Quadra 604 Sul, Av. NS-02, Palmas-TO', latitude: -10.2190, longitude: -48.3290, duracao_minima: 60, intervalo_preparo: 10,
        comodidades: ['Grama sintética', 'Iluminação', 'Arquibancada', 'Lanchonete'], sinal_percentual: 50,
        horarios: todosOsDias.map((d) => ({ dia_semana: d, abre: '07:00', fecha: '23:00' })),
        tarifas: porHora(todosOsDias, [['07:00', '18:00', 10000], ['18:00', '23:00', 14000]]),
        fotos: ['/fotos/futsal.jpg?604-sul'],
      },
    ],
  },
  {
    cnpj: '60780900000120', razao_social: 'Centro Social Padre Alcides Spolidoro', nome_fantasia: 'Centro Social Padre Alcides', email: 'contato@padrealcides.exemplo',
    whatsapp: '5563994440031', endereco: 'Quadra 308 Sul, Plano Diretor Sul, Palmas-TO', cep: '77021062', plano: 'Essencial',
    gestor: { nome: 'Irmã Lúcia Ferreira', cpf: '66699922203', email: 'gestor@padrealcides.exemplo', telefone: '5563994440032' },
    espacos: [
      {
        nome: 'Salão Comunitário Padre Alcides', categoria: 'Salão de festas', capacidade: 150, regiao: 'Plano Diretor Sul',
        descricao: 'Salão do centro social mantido pelos padres estigmatinos, usado em aniversários, encontros e formaturas.',
        endereco: 'Quadra 308 Sul, Palmas-TO', latitude: -10.1985, longitude: -48.3165, duracao_minima: 240, intervalo_preparo: 120,
        comodidades: ['Cozinha', 'Mesas e cadeiras', 'Banheiros', 'Estacionamento'], sinal_percentual: 30, taxa_limpeza_centavos: 15000, exige_aprovacao: true,
        horarios: [5, 6, 0].map((d) => ({ dia_semana: d, abre: '08:00', fecha: '23:59' })),
        tarifas: [5, 6, 0].map((d) => ({ modalidade: 'diaria', dia_semana: d, inicio: null, fim: null, valor_centavos: d === 6 ? 80000 : 60000 })),
        fotos: ['/fotos/salao.jpg'],
      },
    ],
  },
  {
    cnpj: '70890010000125', razao_social: 'Lean Espaço Empresarial Ltda', nome_fantasia: 'Lean Offices', email: 'contato@leanoffices.exemplo',
    whatsapp: '5563994440041', endereco: 'Ed. Bastos, 104 Norte, LO-04, Lote 27, Plano Diretor Norte, Palmas-TO', cep: '77006032', plano: 'Profissional',
    gestor: { nome: 'Fernanda Lopes', cpf: '77700033340', email: 'gestor@leanoffices.exemplo', telefone: '5563994440042' },
    espacos: [
      {
        nome: 'Sala de Reunião Lean Offices', categoria: 'Sala de reunião', capacidade: 8, regiao: 'Plano Diretor Norte',
        descricao: 'Sala de reunião com TV e videoconferência no Ed. Bastos, em frente à Praça dos Povos Indígenas.',
        endereco: 'Ed. Bastos, 104 Norte, LO-04, Lote 27, Palmas-TO', latitude: -10.1797, longitude: -48.3317, duracao_minima: 60, intervalo_preparo: 15,
        comodidades: ['Wi-Fi', 'TV', 'Ar-condicionado', 'Café expresso', 'Acesso 24h'], sinal_percentual: 100,
        horarios: todosOsDias.map((d) => ({ dia_semana: d, abre: '00:00', fecha: '23:59' })),
        tarifas: porHora(todosOsDias, [['00:00', '23:59', 7000]]),
        fotos: ['/fotos/sala-reuniao.jpg'],
      },
      {
        nome: 'Miniauditório Lean Offices', categoria: 'Auditório', capacidade: 30, regiao: 'Plano Diretor Norte',
        descricao: 'Miniauditório com projetor e som para cursos, workshops e palestras.',
        endereco: 'Ed. Bastos, 104 Norte, LO-04, Lote 27, Palmas-TO', latitude: -10.1797, longitude: -48.3317, duracao_minima: 120, intervalo_preparo: 30,
        comodidades: ['Projetor', 'Som', 'Wi-Fi', 'Ar-condicionado', 'Copa'], sinal_percentual: 50,
        horarios: todosOsDias.map((d) => ({ dia_semana: d, abre: '07:00', fecha: '22:00' })),
        tarifas: [
          ...porHora(todosOsDias, [['07:00', '22:00', 15000]]),
          ...todosOsDias.flatMap((d) => [
            { modalidade: 'periodo', dia_semana: d, inicio: '08:00', fim: '12:00', valor_centavos: 50000 },
            { modalidade: 'periodo', dia_semana: d, inicio: '13:00', fim: '18:00', valor_centavos: 60000 },
          ]),
        ],
        fotos: ['/fotos/auditorio.jpg'],
      },
      {
        nome: 'Sala Privativa Lean Offices', categoria: 'Sala de coworking', capacidade: 6, regiao: 'Plano Diretor Norte',
        descricao: 'Sala privativa mobiliada para equipes de 2 a 6 pessoas, por diária, com copa e recepção.',
        endereco: 'Ed. Bastos, 104 Norte, LO-04, Lote 27, Palmas-TO', latitude: -10.1797, longitude: -48.3317, duracao_minima: 60, intervalo_preparo: 0,
        comodidades: ['Wi-Fi', 'Ar-condicionado', 'Café expresso', 'Recepção', 'Acesso 24h'], sinal_percentual: 100,
        horarios: [1, 2, 3, 4, 5].map((d) => ({ dia_semana: d, abre: '00:00', fecha: '23:59' })),
        tarifas: [1, 2, 3, 4, 5].map((d) => ({ modalidade: 'diaria', dia_semana: d, inicio: null, fim: null, valor_centavos: 18000 })),
        fotos: ['/fotos/sala-reuniao.jpg?privativa'],
      },
    ],
  },
];

export const clientes = [
  { nome: 'Ana Paula Souza', cpf: '12345678909', data_nascimento: '1995-04-12', email: 'ana@cliente.exemplo', telefone: '5563993330001', whatsapp_optin: true },
  { nome: 'Bruno Lima', cpf: '98765432100', data_nascimento: '1988-09-30', email: 'bruno@cliente.exemplo', telefone: '5563993330002', whatsapp_optin: false },
];

// Regiões procuradas na vitrine (peso relativo); Taquari e Aureny não têm espaço: demanda sem oferta no relatório.
export const regioesBuscadas = [['Plano Diretor Sul', 5], ['Plano Diretor Norte', 4], ['Orla da Graciosa', 3], ['Taquaralto', 2], ['Taquari', 2], ['Aureny', 1]];
