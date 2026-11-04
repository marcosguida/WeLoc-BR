# Design do WeLoc BR

Este é o sistema visual do front-end, com verdes, brancos e cinzas. A referência foi a linguagem de sites comparadores. Aqui ela está adaptada a uma vitrine de espaços (RF07), a uma área do cliente e a um painel de empresa. Vale para todas as telas e para os e-mails transacionais.

## Visão geral

O WeLoc BR é um **comparador de espaços com cara de serviço confiável**.
- **Vitrine:** abre com uma faixa verde saturada (`hero`) com o título e a busca. É o único lugar onde a marca levanta a voz. Logo abaixo, a página cai para branco e cinza claro, e cards de espaços, filtros e horários fazem o trabalho.
- **Painel da empresa:** é ainda mais quieto. Tabelas, calendário e formulários sobre branco, separados por fios e lavagens de menta.

**Características:**
- **Verde de ação:** um único verde, `primaria`, preenche todo botão de ação, estado ativo, aba selecionada e estrela de avaliação.
- **Menta no lugar de sombra:** uma escada de mentas (`menta-50` → `menta-100` → `menta-200`) cobre as maiores superfícies e separa seções sem sombra.
- **Cantos quase retos:** botões com 2 px, cards com até 8 px. Passa precisão e confiança, que é o que se espera de quem cobra sinal de uma reserva.
- **Quase sem sombra:** a separação vem de fios (`fio`) e preenchimentos de menta.
- **Ênfase em lima:** a família lima dá ênfase onde o verde não aparece, por exemplo texto sobre a faixa verde ou o selo "Mais reservado".
- **Contraste de peso:** títulos em preto puro (`tinta`) e texto corrido em peso 300. A hierarquia vem do contraste de peso, não do tamanho.
- **Sem tom quente:** a paleta corre do verde ao cinza. A única cor fora da família é o vermelho de erro, e o âmbar aparece só em status.

## Cores

### Marca e ênfase

| Token | Hex | Uso |
|---|---|---|
| `primaria` | `#008254` | Botão principal, estado ativo, estrelas, links, base do degradê do `hero` |
| `primaria-escura` | `#006642` | Texto verde sobre menta, `bloco-indicador`, hover do botão principal |
| `floresta` | `#00482f` | Fim mais escuro do degradê do `hero`, rodapé do painel |
| `lima-logo` | `#8dc63f` | Só no símbolo do logotipo |
| `lima-destaque` | `#9ae600` | Uma palavra do título do `hero` (só em ≥ 24 px) |
| `lima-painel` | `#e8fdac` | Fundo do `painel-dica` e do `selo-destaque` |
| `lima-fita` | `#a8ea4c` | Ponta lima da `faixa-campanha` (página "Para empresas") |

### Superfícies

| Token | Hex | Uso |
|---|---|---|
| `fundo` | `#ffffff` | Página, barra de navegação, cards |
| `fundo-suave` | `#f7f7f7` | Fundo de listagens longas, painel, rodapé, `botao-secundario` |
| `menta-50` | `#effcf8` | `secao-menta`, ícone de categoria inativo, horário livre |
| `menta-100` | `#e3faf2` | Moldura de fotos, `selo-ribbon` |
| `menta-200` | `#b7ecda` | Pequenos preenchimentos de ênfase, horário selecionado no hover |
| `fio` | `#ebebec` | Divisória entre linhas de tabela e dentro de cards |
| `fio-forte` | `#d8d9da` | Borda de `card-espaco`, `botao-contorno`, `linha-acordeao` |
| `borda-campo` | `#7d8085` | Borda de campos de formulário (contraste 3,96:1, exigido para componentes) |

### Texto

| Token | Hex | Uso |
|---|---|---|
| `tinta` | `#000000` | Títulos e nomes de espaço. Preto puro. |
| `corpo` | `#3d4045` | Texto corrido, rótulos de ficha |
| `apagado` | `#64666a` | Legendas, avisos legais, `sobretitulo` |
| `fraco` | `#b1b3b5` | Só decoração e item desabilitado (2,1:1, nunca texto informativo) |
| `sobre-primaria` | `#ffffff` | Texto sobre verde |

### Semânticas

| Token | Hex | Uso |
|---|---|---|
| `erro` | `#de2828` | Validação de formulário, ação destrutiva, status cancelada/expirada |
| `erro-forte` | `#b3261e` | Texto de erro pequeno sobre fundo claro |
| `aviso` | `#8a5a00` sobre `#fff4d6` | Status "aguardando aprovação" e "pré-reserva expirando" |
| `sucesso` | `primaria` sobre `menta-50` | Status confirmada e concluída. O verde da marca já é o sucesso. |

Os links usam `primaria` sublinhada. Não há azul de link: a paleta fica em verde, branco e cinza.

### Contraste (RNF11, WCAG AA)

| Par | Contraste | Regra |
|---|---|---|
| `primaria` sobre `fundo` | 4,86:1 | Pode ser usada em texto de qualquer tamanho |
| `sobre-primaria` sobre `primaria-escura` | 7,05:1 | OK |
| `primaria` sobre `menta-50` | 4,62:1 | OK |
| `primaria` sobre `menta-100` | 4,45:1 | **Reprova** em texto pequeno. Sobre `menta-100` e `menta-200`, use `primaria-escura`. |
| `lima-painel` sobre `primaria` | 4,41:1 | **Reprova** em texto pequeno. Selos sobre a faixa verde vão em branco, ou em lima só sobre `primaria-escura`. |
| `lima-destaque` sobre `primaria` | 3,17:1 | Só em texto grande (título ≥ 24 px bold) |
| `fraco` sobre `fundo` | 2,10:1 | Nunca em texto que precise ser lido |
| `fio-forte` sobre `fundo` | 1,41:1 | Borda decorativa de card. Para campos, use `borda-campo`. |

## Tipografia

### Família

**Montserrat** (Google Fonts, livre), nos pesos 300, 500, 600 e 700. É o substituto geométrico mais próximo do estilo da referência. Em tamanhos de título, aplique `letter-spacing: -0.01em`, porque a Montserrat é um pouco mais larga.

```html
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@300;500;600;700&display=swap" rel="stylesheet">
```

Pilha de fallback: `Montserrat, "Segoe UI", Roboto, Arial, sans-serif`.

### Hierarquia

| Token | Tamanho | Peso | Altura de linha | Uso |
|---|---|---|---|---|
| `display-xl` | 44px (desktop) / 32px (360 px) | 700 | 1.15 | Título do `hero` da vitrine |
| `display-lg` | 36px / 28px | 700 | 1.2 | Nome do espaço na página do espaço |
| `titulo-1` | 28px / 24px | 700 | 1.25 | Títulos de seção |
| `titulo-2` | 22px / 20px | 700 | 1.3 | Subseções, título de modal |
| `valor-destaque` | 24px | 700 | 1.2 | Preço "a partir de", indicadores do painel |
| `titulo-3` | 18px | 700 | 1.3 | Título de card |
| `titulo-4` | 18px | 500 | 1.3 | Subtítulo leve |
| `corpo-lg` | 18px | 300 | 1.5 | Parágrafo de abertura |
| `corpo-md` | 16px | 300 | 1.5 | Texto corrido |
| `corpo-sm` | 14px | 400 | 1.5 | Tabelas e legendas (400 e não 300: em 14 px o peso 300 fica ilegível em tela barata de celular) |
| `rotulo-ui` | 14px | 700 | 1.2 | Botões, navegação, abas |
| `ui-sm` | 13px | 500 | 1.3 | Interface densa do painel |
| `legenda` | 12px | 500 | 1.4 | Rótulo de campo, aviso legal |
| `sobretitulo` | 12px | 700 | 1.2 | Rótulo de seção em MAIÚSCULAS |
| `micro` | 11px | 500 | 1.4 | Selos e letras miúdas (nunca abaixo disso) |

### Princípios
- **Peso antes de tamanho:** o contraste entre corpo 300 e título 700 é o que separa os níveis.
- **Maiúsculas** só em `sobretitulo` e em rótulo de botão. Título nunca vai em maiúsculas.
- **Números** de preço e horário usam `font-variant-numeric: tabular-nums`, para que colunas de valores alinhem.
- **Formatos (RNF13):**
  - dinheiro: `R$ 1.500,00`, com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`;
  - data: `sáb., 7 de dez.`;
  - hora: `18:00`, sempre no fuso de Palmas.

## Layout

### Espaçamento
- **Base:** 8 px.
- **Tokens:** `esp-xxs` 4 · `esp-xs` 8 · `esp-sm` 12 · `esp-md` 16 · `esp-lg` 20 · `esp-xl` 24 · `esp-xxl` 32 · `esp-secao` 40 px.
- `esp-md` (16 px) é o preenchimento universal de controle. O `botao-primario` usa 16 px nos quatro lados, o que dá a proporção quadrada e robusta.
- **Dentro e entre componentes:** pouco espaço dentro dos componentes (linhas de tabela coladas, separadas só por `fio`) e espaço generoso entre blocos.

### Grade
- Container de até 1200 px, com 16 px de margem lateral no celular e 24 px a partir de 768 px.
- **Vitrine:**
  - grade de `card-espaco` em 1 coluna (< 600 px), 2 colunas (600–1023 px) e 3 colunas (≥ 1024 px);
  - filtros numa barra superior no celular e numa coluna lateral de 280 px no desktop.
- **Página do espaço:**
  - coluna de conteúdo (fotos, descrição, ficha, regras, política);
  - card de reserva fixo à direita no desktop, que no celular vira barra fixa no rodapé com preço e botão.
- **Painel:**
  - barra lateral de 240 px (vira menu no celular);
  - área de trabalho em `fundo-suave` com cards brancos.

### Breakpoints (RNF01: testar em 360, 768 e 1366 px)

| Nome | Largura | O que muda |
|---|---|---|
| Celular | < 600px | 1 coluna; tabelas viram cards empilhados; filtros em gaveta; card de reserva vira barra fixa |
| Celular grande | 600–767px | 2 colunas de cards na vitrine |
| Tablet | 768–1023px | Trilha de categorias rola na horizontal; painel com menu recolhível |
| Notebook | 1024–1365px | Layout completo com margens menores |
| Desktop | ≥ 1366px | Layout completo na largura do container |

### Toque e foco
- Todo alvo de toque tem no mínimo **44 × 44 px**. O `botao-contorno` (8 px × 16 px) estende a área clicável com `min-height: 44px` no celular.
- O foco visível é igual em todos os elementos: `outline: 2px solid var(--cor-primaria); outline-offset: 2px`. Nunca remova o outline sem substituto.

## Elevação

| Nível | Tratamento | Uso |
|---|---|---|
| 0 | Plano sobre `fundo` | Texto, linhas de tabela, títulos |
| 1 | Fio de 1 px `fio` | Divisórias de linha e de ficha |
| 2 | Borda de 1 px `fio-forte` | `card-espaco`, `botao-contorno`, `linha-acordeao` |
| 3 | `0 4px 16px rgba(100,102,106,.05), 0 16px 40px rgba(100,102,104,.05)` | `botao-primario`, card de reserva fixo |
| 4 | `0 20px 25px -5px rgba(0,0,0,.04), 0 8px 10px -6px rgba(0,0,0,.04)` | Modal, gaveta de filtros, toast |

O sistema é deliberadamente plano. As sombras ficam em 4–5% de opacidade: registram como um assentamento, não como elevação. A profundidade vem dos blocos de cor (faixa verde → branco → menta), não da sombra.

## Formas

| Token | Valor | Uso |
|---|---|---|
| `raio-0` | 0 | Faixa `hero`, `selo-ribbon`, bordas de tabela |
| `raio-xs` | 2px | `botao-primario`, `botao-secundario`, campo de busca, campos de formulário |
| `raio-sm` | 4px | Blocos pequenos, células de horário |
| `raio-lg` | 8px | `card-espaco`, `botao-contorno`, `linha-acordeao`, `painel-dica`, `bloco-indicador`, modal |
| `raio-xl` | 10px | `selo-status`, `selo-destaque` |
| `raio-xxl` | 12px | `tile-categoria` |
| `raio-xxxl` | 16px | `secao-menta`, moldura de foto |
| `raio-total` | 9999px | Avatar, ícone de categoria, controles do carrossel |

O peso do uso fica na ponta pequena: controles em 2 px, cards em 8 px. Só superfícies decorativas chegam a 16 px.

Os campos de formulário divergem da referência: **têm borda própria** (1 px `borda-campo`, `raio-xs`). Formulários de cadastro precisam de limites visíveis (WCAG 1.4.11).

### Fotos dos espaços
- **Formato:** proporção 4:3 em todos os cards e 16:9 na galeria da página do espaço, com `object-fit: cover`. Fotos enviadas como JPG ou PNG de até 5 MB (RF04).
- **Moldura:** a foto fica dentro de uma moldura `menta-100` com `raio-lg` no card e `raio-xxxl` na galeria. Enquanto carrega, o fundo menta aparece no lugar.
- **Texto alternativo:** toda foto leva `alt` com o nome do espaço e o que aparece ("Quadra Society 104 Sul, vista da arquibancada").

## Componentes

### Botões

**`botao-primario`**: a ação verde ("RESERVAR", "BUSCAR", "SALVAR")
- Fundo `primaria`, texto `sobre-primaria`, `rotulo-ui` em maiúsculas, `raio-xs`, preenchimento 16 px, elevação 3.
- Hover e ativo: fundo `primaria-escura`. Desabilitado: fundo `fio-forte` e texto `apagado`.
- No celular, em formulários e no card de reserva, ocupa a largura toda.

**`botao-secundario`**: a ação quieta ("ENTRAR", "CANCELAR")
- Fundo `fundo-suave`, texto `primaria`, mesma geometria do primário. Os dois formam um par: um controle, dois pesos.

**`botao-contorno`**: a ação utilitária compacta ("Filtrar", "Editar", "Ver mais")
- Sem preenchimento, borda 1 px `fio-forte`, texto `primaria`, `rotulo-ui` sem maiúsculas, `raio-lg`, preenchimento 8 px × 16 px.

**`botao-perigo`**: só para ações destrutivas (excluir espaço, excluir conta)
- Sem preenchimento, borda e texto `erro`, sempre com confirmação em modal.

### Cartões e contêineres

**`card-espaco`**: o cartão da vitrine
- Fundo `fundo`, borda `fio-forte`, `raio-lg`, sem sombra.
- Conteúdo, de cima para baixo:
  1. foto 4:3;
  2. `sobretitulo` com a categoria;
  3. nome em `titulo-3`;
  4. linha `apagado` com região e "até 80 pessoas";
  5. preço "a partir de **R$ 80**/hora" em `valor-destaque` `primaria`;
  6. nota média com estrelas `primaria`.
- O card inteiro é clicável (um único `<a>`) e não leva botão interno na vitrine.

**`tile-categoria`**: atalhos da home (salão de festas, quadra, coworking...)
- Fundo `fundo`, `raio-xxl`, ilustração plana de 64 px no topo, título em bold e uma linha `apagado`. Uma seta diagonal pequena fica no canto superior direito.

**`secao-menta`**
- Fundo `menta-50`, `raio-xxxl`. Agrupa as categorias da home e a seção "Como funciona" sem borda nem sombra.

**`painel-dica`**: avisos que o cliente precisa ler (política de cancelamento, regras de uso, "esta reserva precisa de aprovação")
- Fundo `lima-painel`, texto `tinta`, `raio-lg`, rótulo em bold iniciado por seta ("→ Cancelamento grátis até 7 dias antes").

**`bloco-indicador`**: números do painel da empresa
- Fundo `primaria-escura`, texto `sobre-primaria`. Valor em `valor-destaque` e rótulo em `legenda` abaixo.
- O atendente não vê blocos de receita (RN14).

**`ficha-item`**: rótulo acima do valor, em grade de 2 a 4 colunas na página do espaço
- Rótulo `legenda` em `corpo`, valor em `corpo-md` bold `tinta`.
- Itens: capacidade, duração mínima, antecedência, sinal, taxa de limpeza.
- Fio `fio` na borda esquerda de cada item.

**`linha-acordeao`**: regras, comodidades e perguntas frequentes
- Fundo `fundo`, `rotulo-ui`, ícone à esquerda e chevron à direita, separadas por `fio`. Use `<details>`/`<summary>` nativos.

### Formulários

**`campo-texto`**
- Fundo `fundo`, borda 1 px `borda-campo`, `raio-xs`, altura mínima 44 px, texto `corpo-md` `tinta`.
- O rótulo vai **sempre visível acima** do campo, em `legenda` bold. Placeholder não substitui rótulo.
- **Foco:** borda `primaria` de 2 px.
- **Erro:** borda `erro` e mensagem `erro-forte` em `legenda` abaixo, ligada por `aria-describedby`. As mensagens são as que a API devolve em `erro.detalhes`.
- **Máscaras:** CPF `000.000.000-00`, CNPJ `00.000.000/0000-00` (aceita letras), telefone `(63) 90000-0000`, CEP `00000-000`. Use `inputmode="numeric"` onde couber.

**Consentimentos (LGPD)**
- O aceite dos termos e o opt-in de WhatsApp são **caixas separadas e desmarcadas**.
- O WhatsApp aparece como opcional, com o texto "Você pode desativar quando quiser".

### Navegação

**`barra-nav`**
- Fundo `fundo` em todas as páginas, inclusive sobre o `hero`.
- Logotipo à esquerda, depois "Espaços" e "Para empresas". À direita, `botao-secundario` "ENTRAR" e `botao-primario` "CADASTRAR".
- No celular ficam só o logotipo, o ícone de busca e o menu.

**`trilha-categorias`**
- Círculos de 44 px com rótulo embaixo.
- Ativo: fundo `primaria` com ícone branco. Inativo: fundo `menta-50` com ícone `primaria`.
- No celular rola na horizontal, sem quebrar linha.

**`barra-lateral-painel`**
- Itens com ícone e rótulo. O ativo tem barra de 3 px `primaria` à esquerda, fundo `menta-50` e texto `primaria-escura`.
- Itens que o perfil não pode acessar **não aparecem** (atendente não vê Financeiro nem Configurações).

**`rodape`**
- Fundo `fundo-suave`, texto `corpo` em `corpo-sm`. Traz os links de termos, privacidade e preferências de cookies.

### Componentes próprios do WeLoc

**`hero`**: abre a home e a página "Para empresas"
- Degradê horizontal de `primaria` para `floresta`, texto `sobre-primaria`, largura total e cantos retos.
- Título em `display-xl`, com no máximo uma palavra em `lima-destaque` ("Reserve o espaço **certo** em Palmas").
- A busca fica logo abaixo do título, num bloco branco de `raio-xs`: categoria, data, horário, pessoas e `botao-primario` "BUSCAR".
- O verde **não continua** abaixo do `hero`.

**`grade-horarios`**: horários livres na página do espaço
- Células de `raio-sm` com o horário em `ui-sm` e `tabular-nums`.
- Estados:

| Estado | Estilo |
|---|---|
| Livre | Fundo `menta-50`, texto `primaria-escura`, borda `fio` |
| Selecionado | Fundo `primaria`, texto branco |
| Ocupado ou bloqueado | Fundo `fundo-suave`, texto `fraco` riscado, `aria-disabled="true"` |
| Fora do horário | Não é exibido |

- Mostra os próximos dias em abas roláveis ("hoje", "amanhã", "sáb., 7").

**`selo-status`**: status da reserva (enum `status_reserva`)

| Status | Texto | Estilo |
|---|---|---|
| `pre_reserva` | Pré-reserva (expira em 30 min) | `aviso` |
| `aguardando_aprovacao` | Aguardando aprovação | `aviso` |
| `confirmada` | Confirmada | `primaria-escura` sobre `menta-50` |
| `em_uso` | Em uso | `sobre-primaria` sobre `primaria` |
| `concluida` | Concluída | `corpo` sobre `fundo-suave` |
| `cancelada` | Cancelada | `erro-forte` sobre `#fdecea` |
| `expirada` | Expirada | `apagado` sobre `fundo-suave` |
| `nao_compareceu` | Não compareceu | `erro-forte` sobre `#fdecea` |

O status vem sempre com texto e nunca só com cor (WCAG 1.4.1).

**`selo-destaque`**: "Mais reservado", "Novo"
- Fundo `lima-painel`, texto `primaria-escura`, `sobretitulo`, `raio-xl`. Fica no canto superior esquerdo da foto do `card-espaco`, no máximo um por card.

**`linha-tabela`**: listas do painel (reservas, espaços, equipe, bloqueios)
- Cabeçalho em `sobretitulo` `apagado` sobre `fundo-suave`, corpo em `corpo-sm`.
- Linhas separadas por `fio`, sem divisórias verticais. A ação fica na última coluna.
- Abaixo de 768 px, cada linha vira um card empilhado.

**`calendario-painel`**: visão semanal das reservas (RF12)
- Grade com `fio` nas horas.
- Reservas em blocos `raio-sm`, com fundo pela cor do `selo-status`.
- Bloqueios com hachura diagonal `fio-forte` e o motivo em `legenda`.

**`aviso-toast`**
- Fundo `tinta` (preto), texto branco, `raio-lg`, elevação 4, no canto inferior. No celular ocupa a largura toda.
- Some em 5 s e é anunciado por `role="status"`. Para erro, use `role="alert"`.

**`estado-vazio`**
- Moldura `menta-50` com `raio-xxxl` e ilustração plana.
- Frase direta ("Nenhum espaço livre nesse horário") e um `botao-contorno` com a próxima ação ("Limpar filtros").

## E-mails transacionais

- **Layout:** fundo `#f4f5f7`, card branco de até 560 px, título em `tinta`, botão `primaria` com `raio-xs`.
- **Fonte:** Arial (fontes web não são confiáveis em clientes de e-mail).
- **Conteúdo:** título em bold, um parágrafo, um botão e o link em texto puro abaixo.

## Faça

- Gaste a `primaria` só em ações e estados ativos.
- Use a escada de mentas para separar seções; ela é o substituto da sombra.
- Controles em `raio-xs`, cards em `raio-lg`; guarde `raio-xxxl` para painéis decorativos e molduras.
- Separe linhas de tabela com um único `fio`, sem divisórias verticais.
- Use a família lima para ênfase sobre fundo verde, onde a `primaria` sumiria.
- Títulos em `tinta` preto puro e texto corrido em peso 300 (≥ 16 px).
- Coloque rótulo `legenda` acima de cada valor na ficha do espaço, nunca na mesma linha.
- Abra a home com o `hero` e caia direto para fundo claro.
- Teste toda tela em 360 px antes de 1366 px.

## Não faça

- Não arredonde os botões preenchidos; o `raio-xs` é intencional.
- Não ponha sombra em card; use a borda `fio-forte`.
- Não leve o verde do `hero` para o corpo da página nem use como fundo de card.
- Não introduza cor quente fora dos status (`aviso` e `erro`).
- Não use corpo acima de peso 300 em 16 px nem títulos abaixo de 700; isso achata a hierarquia.
- Não use `lima-painel` como cor de texto sobre branco; o lima só funciona como fundo ou como texto sobre verde-escuro.
- Não use `primaria` como texto sobre `menta-100`/`menta-200` (reprova o contraste); use `primaria-escura`.
- Não use `fraco` em texto que precise ser lido.
- Não mostre ao atendente botões ou menus que ele não pode usar; esconder é melhor do que exibir e recusar.

## Tokens em CSS

```css
:root {
  /* marca */
  --cor-primaria: #008254;
  --cor-primaria-escura: #006642;
  --cor-floresta: #00482f;
  --cor-lima-logo: #8dc63f;
  --cor-lima-destaque: #9ae600;
  --cor-lima-painel: #e8fdac;
  --cor-lima-fita: #a8ea4c;
  /* superfícies */
  --cor-fundo: #ffffff;
  --cor-fundo-suave: #f7f7f7;
  --cor-menta-50: #effcf8;
  --cor-menta-100: #e3faf2;
  --cor-menta-200: #b7ecda;
  --cor-fio: #ebebec;
  --cor-fio-forte: #d8d9da;
  --cor-borda-campo: #7d8085;
  /* texto */
  --cor-tinta: #000000;
  --cor-corpo: #3d4045;
  --cor-apagado: #64666a;
  --cor-fraco: #b1b3b5;
  --cor-sobre-primaria: #ffffff;
  /* semânticas */
  --cor-erro: #de2828;
  --cor-erro-forte: #b3261e;
  --cor-erro-fundo: #fdecea;
  --cor-aviso: #8a5a00;
  --cor-aviso-fundo: #fff4d6;

  /* tipografia */
  --fonte: Montserrat, "Segoe UI", Roboto, Arial, sans-serif;

  /* espaçamento */
  --esp-xxs: 4px; --esp-xs: 8px; --esp-sm: 12px; --esp-md: 16px;
  --esp-lg: 20px; --esp-xl: 24px; --esp-xxl: 32px; --esp-secao: 40px;

  /* raios */
  --raio-xs: 2px; --raio-sm: 4px; --raio-lg: 8px; --raio-xl: 10px;
  --raio-xxl: 12px; --raio-xxxl: 16px; --raio-total: 9999px;

  /* elevação */
  --sombra-3: 0 4px 16px rgba(100, 102, 106, .05), 0 16px 40px rgba(100, 102, 104, .05);
  --sombra-4: 0 20px 25px -5px rgba(0, 0, 0, .04), 0 8px 10px -6px rgba(0, 0, 0, .04);
}
```
