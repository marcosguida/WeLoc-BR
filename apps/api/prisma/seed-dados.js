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
        fotos: ['/fotos/futsal.jpg?104-sul'],
      },
      {
        nome: 'Quadra de Areia Taquaralto', categoria: 'Quadra esportiva', capacidade: 8, regiao: 'Taquaralto',
        endereco: 'Av. Tocantins, Taquaralto, Palmas-TO', latitude: -10.3283, longitude: -48.2930, duracao_minima: 60, intervalo_preparo: 0,
        comodidades: ['Iluminação', 'Bebedouro'], sinal_percentual: 30,
        horarios: todosOsDias.map((d) => ({ dia_semana: d, abre: '06:00', fecha: '22:00' })),
        tarifas: porHora(todosOsDias, [['06:00', '17:00', 5000], ['17:00', '22:00', 7000]]),
        fotos: ['/fotos/quadra.jpg?taquaralto'],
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
        fotos: ['/fotos/salao.jpg?406-norte'],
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
        fotos: ['/fotos/sala-reuniao.jpg?orla-14'],
      },
    ],
  },
  {
    // Endereço e telefone reais; CNPJ, razão social, e-mail e gestor são fictícios até a empresa enviar os dados.
    cnpj: '30450670000170', razao_social: 'Flu Sports Escolinhas Esportivas Ltda', nome_fantasia: 'Flu Sports - Escolinhas do Fluminense', email: 'contato@flusports.exemplo',
    whatsapp: '556332146444', endereco: '404 Sul (ARSE 41), Avenida 2, Plano Diretor Sul, Palmas-TO', cep: '77021500', plano: 'Profissional',
    gestor: { nome: 'Gestor Flu Sports', cpf: '33366699957', email: 'gestor@flusports.exemplo', telefone: '556332146444' },
    espacos: [
      {
        nome: 'Campo Society Flu Sports', categoria: 'Quadra esportiva', capacidade: 14, regiao: 'Plano Diretor Sul',
        endereco: '404 Sul (ARSE 41), Avenida 2, Palmas-TO', latitude: -10.1975, longitude: -48.3215, duracao_minima: 60, intervalo_preparo: 10,
        comodidades: ['Grama sintética', 'Iluminação', 'Vestiário', 'Lanchonete', 'Estacionamento'], sinal_percentual: 50,
        horarios: todosOsDias.map((d) => ({ dia_semana: d, abre: '07:00', fecha: '23:00' })),
        tarifas: porHora(todosOsDias, [['07:00', '18:00', 12000], ['18:00', '23:00', 16000]]),
        fotos: ['/fotos/seed/flu-sports-society.jpg'],
      },
      {
        nome: 'Quadra de Areia Flu Sports', categoria: 'Quadra esportiva', capacidade: 10, regiao: 'Plano Diretor Sul',
        endereco: '404 Sul (ARSE 41), Avenida 2, Palmas-TO', latitude: -10.1975, longitude: -48.3215, duracao_minima: 60, intervalo_preparo: 0,
        comodidades: ['Iluminação', 'Lanchonete', 'Estacionamento'], sinal_percentual: 30,
        horarios: todosOsDias.map((d) => ({ dia_semana: d, abre: '07:00', fecha: '22:00' })),
        tarifas: porHora(todosOsDias, [['07:00', '17:00', 6000], ['17:00', '22:00', 8000]]),
        fotos: ['/fotos/seed/flu-sports-areia.jpg', '/fotos/seed/flu-sports-areia-2.jpg'],
      },
    ],
  },
  {
    // Endereço, CEP e telefone reais (Google); CNPJ, razão social, e-mail e gestor são fictícios até a empresa enviar os dados.
    cnpj: '40560780000149', razao_social: 'Escola Flamengo Palmas Ltda', nome_fantasia: 'Escola Flamengo Palmas', email: 'contato@escolaflamengo.exemplo',
    whatsapp: '5563999428676', endereco: 'Quadra 212 Sul, Rua SR 13, 5, Plano Diretor Sul, Palmas-TO', cep: '77020618', plano: 'Profissional',
    gestor: { nome: 'Gestor Escola Flamengo', cpf: '44477722214', email: 'gestor@escolaflamengo.exemplo', telefone: '5563999428676' },
    espacos: [
      {
        nome: 'Campo Society Escola Flamengo', categoria: 'Quadra esportiva', capacidade: 14, regiao: 'Plano Diretor Sul',
        endereco: 'Quadra 212 Sul, Rua SR 13, 5, Palmas-TO', latitude: -10.1935, longitude: -48.3390, duracao_minima: 60, intervalo_preparo: 10,
        comodidades: ['Grama sintética', 'Iluminação', 'Vestiário', 'Estacionamento', 'Acessibilidade'], sinal_percentual: 50,
        horarios: todosOsDias.map((d) => ({ dia_semana: d, abre: '07:00', fecha: '23:00' })),
        tarifas: porHora(todosOsDias, [['07:00', '18:00', 12000], ['18:00', '23:00', 16000]]),
        fotos: ['/fotos/seed/escola-flamengo-campo.jpg', '/fotos/seed/escola-flamengo-turma.jpg', '/fotos/seed/escola-flamengo-fachada.jpg', '/fotos/seed/escola-flamengo-entrada.jpg'],
      },
      {
        nome: 'Quadra de Areia Escola Flamengo', categoria: 'Quadra esportiva', capacidade: 8, regiao: 'Plano Diretor Sul',
        endereco: 'Quadra 212 Sul, Rua SR 13, 5, Palmas-TO', latitude: -10.1935, longitude: -48.3390, duracao_minima: 60, intervalo_preparo: 0,
        comodidades: ['Beach tennis', 'Futevôlei', 'Vôlei', 'Iluminação', 'Estacionamento'], sinal_percentual: 30,
        horarios: todosOsDias.map((d) => ({ dia_semana: d, abre: '07:00', fecha: '22:00' })),
        tarifas: porHora(todosOsDias, [['07:00', '17:00', 6000], ['17:00', '22:00', 8000]]),
        fotos: ['/fotos/seed/escola-flamengo-fachada.jpg?society'],
      },
    ],
  },
  {
    // Endereço real; CNPJ, e-mail e gestor fictícios. Espaço sem foto fica fora da vitrine até receber uma.
    cnpj: '50670890000117', razao_social: 'Instituto Federal do Tocantins - Campus Palmas', nome_fantasia: 'IFTO Campus Palmas', email: 'esportes@ifto.exemplo',
    whatsapp: '556332364000', endereco: 'Quadra AE 310 Sul, Av. NS 10, Plano Diretor Sul, Palmas-TO', cep: '77021090', plano: 'Rede',
    gestor: { nome: 'Coordenação de Esportes IFTO', cpf: '55588833325', email: 'gestor@ifto.exemplo', telefone: '556332364000' },
    espacos: [
      ['Ginásio Poliesportivo IFTO', 'Quadra esportiva', 200, ['Futsal', 'Basquete', 'Vôlei', 'Arquibancada', 'Iluminação', 'Vestiário', 'Acessibilidade'], 15000, ['/fotos/seed/ifto-ginasio.jpg', '/fotos/seed/ifto-ginasio-bola.jpg']],
      ['Quadra Anexa IFTO', 'Quadra esportiva', 20, ['Futsal', 'Vôlei', 'Iluminação', 'Acessibilidade'], 8000, []],
      ['Quadra Externa IFTO', 'Quadra esportiva', 14, ['Iluminação', 'Acessibilidade'], 6000, []],
      ['Quadra de Areia IFTO', 'Quadra esportiva', 8, ['Vôlei de areia', 'Iluminação'], 5000, []],
      ['Campo de Futebol IFTO', 'Quadra esportiva', 22, ['Vestiário', 'Acessibilidade'], 15000, []],
      ['Piscina IFTO', 'Área de lazer', 30, ['Vestiário', 'Acessibilidade'], 20000, []],
      ['Área de Convivência IFTO', 'Área de lazer', 80, ['Acessibilidade', 'Banheiros'], 10000, []],
    ].map(([nome, categoria, capacidade, comodidades, valorHora, fotos]) => ({
      nome, categoria, capacidade, comodidades, fotos, regiao: 'Plano Diretor Sul', endereco: 'Quadra AE 310 Sul, Av. NS 10, Palmas-TO',
      latitude: -10.1995, longitude: -48.3115, duracao_minima: 60, intervalo_preparo: 15, sinal_percentual: 50, exige_aprovacao: true,
      horarios: todosOsDias.map((d) => ({ dia_semana: d, abre: '08:00', fecha: '22:00' })),
      tarifas: porHora(todosOsDias, [['08:00', '22:00', valorHora]]),
    })),
  },
  {
    // Endereço e telefone reais; CNPJ, e-mail e gestor fictícios. Só o auditório é alugado.
    cnpj: '60780910000166', razao_social: 'Colégio Militar do Estado do Tocantins - Unidade II Senador Antônio Luiz Maya', nome_fantasia: 'Colégio Militar do Tocantins - Unidade II',
    email: 'eventos@cmto.exemplo', whatsapp: '556332336468', endereco: '206 Norte, Av. LO-11, 4, Lote 04, Plano Diretor Norte, Palmas-TO', cep: '77006218', plano: 'Essencial',
    gestor: { nome: 'Coordenação de Eventos CMTO', cpf: '66611144447', email: 'gestor@cmto.exemplo', telefone: '556332336468' },
    espacos: [
      {
        nome: 'Auditório Colégio Militar 206 Norte', categoria: 'Auditório', capacidade: 400, regiao: 'Plano Diretor Norte',
        endereco: '206 Norte, Av. LO-11, 4, Lote 04, Palmas-TO', latitude: -10.1745, longitude: -48.3300, duracao_minima: 240, intervalo_preparo: 60,
        comodidades: ['Ar-condicionado', 'Palco', 'Projetor', 'Som', 'Acessibilidade', 'Estacionamento'], sinal_percentual: 50, exige_aprovacao: true,
        horarios: todosOsDias.map((d) => ({ dia_semana: d, abre: '08:00', fecha: '22:00' })),
        tarifas: todosOsDias.flatMap((d) => [['08:00', '12:00'], ['13:00', '17:00'], ['18:00', '22:00']].map(([inicio, fim]) => (
          { modalidade: 'periodo', dia_semana: d, inicio, fim, valor_centavos: 80000 }))),
        fotos: ['/fotos/seed/cmto-auditorio.jpg', '/fotos/seed/cmto-fachada.jpg'],
      },
    ],
  },
  {
    // Dados e fotos de leanempresarial.com.br; CNPJ, razão social, e-mail de login e gestor fictícios (o site não traz), preços estimados.
    // Estações, salas privativas e endereço fiscal são mensalidades: o WeLoc reserva por hora/período/diária, então ficaram de fora.
    cnpj: '70891020000185', razao_social: 'Lean Espaço Empresarial Ltda', nome_fantasia: 'Lean Espaço Empresarial', email: 'contato@lean.exemplo',
    whatsapp: '5563981086464', endereco: 'Ed. Freire, 104 Norte, Av. LO-4, Lote 39, Salas 3, 5 e 6, Plano Diretor Norte, Palmas-TO', cep: '77006032', plano: 'Profissional',
    gestor: { nome: 'Gestor Lean', cpf: '77722255558', email: 'gestor@lean.exemplo', telefone: '5563981086464' },
    espacos: [
      {
        nome: 'Sala de Reunião Lean 104 Norte', categoria: 'Sala de reunião', capacidade: 6, regiao: 'Plano Diretor Norte',
        endereco: 'Ed. Freire, 104 Norte, Av. LO-4, Lote 39, Palmas-TO', latitude: -10.1790, longitude: -48.3330, duracao_minima: 60, intervalo_preparo: 15,
        comodidades: ['Wi-Fi', 'TV', 'Ar-condicionado', 'Café', 'Água', 'Recepção'], sinal_percentual: 100,
        horarios: [1, 2, 3, 4, 5].map((d) => ({ dia_semana: d, abre: '08:00', fecha: '18:00' })),
        tarifas: porHora([1, 2, 3, 4, 5], [['08:00', '18:00', 6000]]),
        fotos: ['/fotos/seed/lean-reuniao.jpg', '/fotos/seed/lean-reuniao-2.jpg', '/fotos/seed/lean-recepcao.jpg'],
      },
      {
        nome: 'Miniauditório Lean Offices', categoria: 'Auditório', capacidade: 20, regiao: 'Plano Diretor Norte',
        endereco: 'Ed. Bastos, 104 Norte, LO-04, Lote 27, Salas 03, 04 e 05, Palmas-TO', latitude: -10.1790, longitude: -48.3330, duracao_minima: 240, intervalo_preparo: 30,
        comodidades: ['Wi-Fi', 'TV', 'Ar-condicionado', 'Café', 'Suporte técnico'], sinal_percentual: 50,
        horarios: [1, 2, 3, 4, 5].map((d) => ({ dia_semana: d, abre: '08:00', fecha: '18:00' })),
        tarifas: [1, 2, 3, 4, 5].flatMap((d) => [
          { modalidade: 'periodo', dia_semana: d, inicio: '08:00', fim: '12:00', valor_centavos: 35000 },
          { modalidade: 'periodo', dia_semana: d, inicio: '13:00', fim: '18:00', valor_centavos: 40000 },
          { modalidade: 'diaria', dia_semana: d, inicio: null, fim: null, valor_centavos: 65000 },
        ]),
        fotos: ['/fotos/seed/lean-miniauditorio.jpg', '/fotos/seed/lean-miniauditorio-2.jpg', '/fotos/seed/lean-recepcao-offices.jpg'],
      },
    ],
  },
  {
    // Endereço, CEP, telefone e horário reais; CNPJ, razão social, e-mail e gestor fictícios, preços e capacidades estimados.
    cnpj: '80912030000103', razao_social: 'Mercatto Mall Palmas Ltda', nome_fantasia: 'Mercatto Mall Palmas', email: 'contato@mercatto.exemplo',
    whatsapp: '5563992824345', endereco: '203 Sul, Av. NS 01, 02, Plano Diretor Sul, Palmas-TO', cep: '77015216', plano: 'Essencial',
    gestor: { nome: 'Gestor Mercatto', cpf: '88833366669', email: 'gestor@mercatto.exemplo', telefone: '5563992824345' },
    // Dom a Qua 11h-00h, Qui a Sáb 11h-01h; a agenda não cruza a meia-noite, então fecha às 23:59
    espacos: [
      ['Sala de Reunião Mercatto Mall', 'Sala de reunião', 8, ['Wi-Fi', 'TV', 'Ar-condicionado', 'Serviço de restaurante'], 'hora', ['/fotos/seed/mercatto-reuniao.jpg']],
      ['Espaço Privativo Mercatto Mall', 'Salão de festas', 40, ['Ar-condicionado', 'Cardápio de happy hour', 'Coquetéis', 'Serviço de restaurante'], 'periodo', ['/fotos/seed/mercatto-eventos.jpg']],
    ].map(([nome, categoria, capacidade, comodidades, modalidade, fotos]) => ({
      nome, categoria, capacidade, comodidades, fotos, regiao: 'Plano Diretor Sul', endereco: '203 Sul, Av. NS 01, 02, Palmas-TO',
      latitude: -10.1870, longitude: -48.3350, duracao_minima: modalidade === 'hora' ? 60 : 240, intervalo_preparo: 30,
      sinal_percentual: 50, exige_aprovacao: modalidade === 'periodo',
      horarios: todosOsDias.map((d) => ({ dia_semana: d, abre: '11:00', fecha: '23:59' })),
      tarifas: modalidade === 'hora'
        ? porHora(todosOsDias, [['11:00', '23:59', 8000]])
        : todosOsDias.flatMap((d) => [['11:00', '16:00', 60000], ['18:00', '23:59', 90000]].map(([inicio, fim, valor_centavos]) => (
          { modalidade: 'periodo', dia_semana: d, inicio, fim, valor_centavos }))),
    })),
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
];

export const clientes = [
  { nome: 'Ana Paula Souza', cpf: '12345678909', data_nascimento: '1995-04-12', email: 'ana@cliente.exemplo', telefone: '5563993330001', whatsapp_optin: true },
  { nome: 'Bruno Lima', cpf: '98765432100', data_nascimento: '1988-09-30', email: 'bruno@cliente.exemplo', telefone: '5563993330002', whatsapp_optin: false },
];

// Regiões procuradas na vitrine (peso relativo); Taquari e Aureny não têm espaço: demanda sem oferta no relatório.
export const regioesBuscadas = [['Plano Diretor Sul', 5], ['Plano Diretor Norte', 4], ['Orla da Graciosa', 3], ['Taquaralto', 2], ['Taquari', 2], ['Aureny', 1]];
