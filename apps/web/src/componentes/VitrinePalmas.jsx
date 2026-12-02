import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { dinheiro } from '../formatos.js';
import { Icone } from './AreaAdmin.jsx';

// Mesmos locais do seed (prisma/seed-dados.js); valores aproximados de mercado, pesquisados em nov/2026
const PALMAS = [
  { nome: 'Campo Society Escola Flamengo 212 Sul', local: 'Escola Flamengo Palmas', tipo: 'Campo society', bairro: '212 Sul', capacidade: 14, preco: 12000, unidade: 'hora', foto: '/fotos/futsal.jpg' },
  { nome: 'Campo Society Fluminense 604 Sul', local: 'Escolinha do Fluminense', tipo: 'Campo society', bairro: '604 Sul', capacidade: 14, preco: 10000, unidade: 'hora', foto: '/fotos/quadra.jpg' },
  { nome: 'Quadra Poliesportiva Coberta CMTO II', local: 'Colégio Militar Unidade II', tipo: 'Quadra coberta', bairro: '206 Norte', capacidade: 20, preco: 8000, unidade: 'hora', foto: '/fotos/quadra.jpg' },
  { nome: 'Salão Comunitário Padre Alcides', local: 'Centro Social Padre Alcides', tipo: 'Salão de festas', bairro: '308 Sul', capacidade: 150, preco: 60000, unidade: 'diária', foto: '/fotos/salao.jpg' },
  { nome: 'Sala de Reunião Lean Offices', local: 'Lean Offices', tipo: 'Sala de reunião', bairro: '104 Norte', capacidade: 8, preco: 7000, unidade: 'hora', foto: '/fotos/sala-reuniao.jpg' },
  { nome: 'Miniauditório Lean Offices', local: 'Lean Offices', tipo: 'Auditório', bairro: '104 Norte', capacidade: 30, preco: 15000, unidade: 'hora', foto: '/fotos/auditorio.jpg' },
  { nome: 'Sala Privativa Lean Offices', local: 'Lean Offices', tipo: 'Sala privativa', bairro: '104 Norte', capacidade: 6, preco: 18000, unidade: 'diária', foto: '/fotos/sala-reuniao.jpg' },
];
const busca = (nome) => `/buscar?q=${encodeURIComponent(nome)}`;
const movimentoReduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Formas geométricas animadas ao fundo de uma seção (a seção precisa de position: relative). */
export const Formas = ({ claras }) => (
  <div className={`formas${claras ? ' claras' : ''}`} aria-hidden="true">
    <span className="anel" /><span className="quadrado" /><span className="pontos" /><span className="triangulo" /><span className="disco" />
  </div>
);

/** Carrossel de artes: rolagem nativa com encaixe, avança sozinho e pausa com mouse, foco ou movimento reduzido. */
export function CarrosselArte() {
  const trilho = useRef(null);
  const pausado = useRef(false);
  const [atual, setAtual] = useState(0);
  const slides = PALMAS.slice(0, 5);
  const ir = (i) => trilho.current.scrollTo({ left: i * trilho.current.clientWidth, behavior: 'smooth' });
  useEffect(() => {
    if (movimentoReduzido()) return;
    const t = setInterval(() => { if (!pausado.current) ir((Math.round(trilho.current.scrollLeft / trilho.current.clientWidth) + 1) % slides.length); }, 6000);
    return () => clearInterval(t);
  }, [slides.length]);
  const pausar = (v) => () => { pausado.current = v; };

  return (
    <section className="container pt-5" aria-roledescription="carrossel" aria-label="Espaços em destaque em Palmas"
      onMouseEnter={pausar(true)} onMouseLeave={pausar(false)} onFocus={pausar(true)} onBlur={pausar(false)}>
      <div className="trilho-arte" ref={trilho} onScroll={(ev) => setAtual(Math.round(ev.target.scrollLeft / ev.target.clientWidth))}>
        {slides.map((e, i) => (
          <article key={e.nome} className={`slide-arte arte-${i % 3}`} role="group" aria-roledescription="slide" aria-label={`${i + 1} de ${slides.length}: ${e.nome}`}>
            <Formas />
            <div className="arte-texto">
              <span className="selo-arte">{e.tipo} · {e.bairro}</span>
              <h2>{e.nome}</h2>
              <p className="mb-4">{e.local}, até {e.capacidade} pessoas. Veja o horário livre e pague só o sinal.</p>
              <Link to={busca(e.nome)} className="btn btn-lima">Ver horários →</Link>
            </div>
            <div className="arte-foto" style={{ '--foto': `url(${e.foto})` }}>
              <span className="arte-preco"><small>a partir de</small> <strong className="tabular">{dinheiro(e.preco)}</strong><small>/{e.unidade}</small></span>
            </div>
          </article>
        ))}
      </div>
      <div className="pontos-arte" role="group" aria-label="Escolher slide">
        {slides.map((e, i) => <button key={e.nome} type="button" aria-label={`Slide ${i + 1}`} aria-pressed={atual === i} onClick={() => ir(i)} />)}
      </div>
    </section>
  );
}

/** Celular com duas telas do app que se alternam: busca → horários → reserva confirmada. */
export function Celular() {
  return (
    <section className="secao-celular" aria-labelledby="t-cel">
      <Formas />
      <div className="container py-5 position-relative">
        <div className="row align-items-center g-5">
          <div className="col-lg-5 order-lg-2">
            <p className="sobretitulo-claro mb-2">Feito para o <strong>celular</strong></p>
            <h2 id="t-cel" className="display-lg text-white mb-3">Do racha de sábado à reunião de segunda, tudo no bolso</h2>
            <ul className="lista-check mb-4">
              <li>Busque por bairro, data e número de pessoas</li>
              <li>Horários livres em tempo real, sem ligar para ninguém</li>
              <li>Pague só o sinal e receba o recibo em PDF</li>
              <li>Lembrete e confirmação por e-mail e WhatsApp</li>
            </ul>
            <Link to="/buscar" className="btn btn-lima">Experimentar agora →</Link>
          </div>
          <figure className="col-lg-7 m-0">
            <div className="celular" aria-hidden="true">
              <div className="celular-tela">
                <div className="celular-rolo">
                  <div className="tela">
                    <div className="tela-status"><b>9:41</b><span>WeLoc</span></div>
                    <p className="tela-ola">Olá, Ana<br /><b>Onde vai ser hoje?</b></p>
                    <div className="tela-busca">Society perto da 212 Sul</div>
                    <div className="tela-chips"><span className="ativo">Quadras</span><span>Salões</span><span>Salas</span></div>
                    {PALMAS.slice(0, 3).map((e) => (
                      <div key={e.nome} className="tela-card"><i style={{ '--foto': `url(${e.foto})` }} />
                        <div><b>{e.local}</b><small>{e.bairro} · até {e.capacidade}</small><em>{dinheiro(e.preco)}/{e.unidade}</em></div></div>
                    ))}
                  </div>
                  <div className="tela">
                    <div className="tela-foto" style={{ '--foto': `url(${PALMAS[0].foto})` }} />
                    <b className="d-block mt-2">{PALMAS[0].nome}</b>
                    <small className="d-block mb-2">{PALMAS[0].bairro} · até {PALMAS[0].capacidade} pessoas</small>
                    <small className="d-block fw-bold mb-1">sáb., 22 de nov.</small>
                    <div className="tela-horarios">
                      <span>16:00</span><span className="ocupado">17:00</span><span>18:00</span>
                      <span className="alvo">19:00</span><span>20:00</span><span className="ocupado">21:00</span>
                    </div>
                    <div className="tela-total"><span>Sinal de 50%</span><b>{dinheiro(8000)}</b></div>
                    <div className="tela-botao">RESERVAR</div>
                  </div>
                </div>
                <div className="tela-aviso"><span className="mock-check">✓</span><div><b>Reserva confirmada</b><small>sáb., 19:00 · recibo enviado</small></div></div>
              </div>
            </div>
            <figcaption className="visually-hidden">Ilustração do WeLoc no celular: a busca por quadras, a escolha do horário das 19h e a reserva confirmada.</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

const BENEFICIOS = [
  ['agenda', 'Horário livre na hora', 'A agenda é a mesma que o dono do espaço usa. O que aparece livre está livre.'],
  ['financeiro', 'Preço fechado antes de pagar', 'Tarifa por hora, período ou diária, com taxa de limpeza e sinal já somados.'],
  ['documento', 'Recibo e comprovante', 'Cada reserva gera um recibo em PDF, pronto para prestar contas da vaquinha.'],
  ['sino', 'Lembretes automáticos', 'Confirmação, aprovação e lembrete chegam por e-mail e WhatsApp.'],
  ['cliente', 'Cliente Fiel', 'Quem volta sempre ganha desconto automático nos espaços participantes.'],
  ['espaco', 'Vários espaços, uma conta', 'Quadras, salões, salas e auditórios de Palmas lado a lado para comparar.'],
];

export function Beneficios() {
  return (
    <section className="secao-beneficios py-5" aria-labelledby="t-ben">
      <Formas claras />
      <div className="container position-relative">
        <p className="sobretitulo mb-2">Por que reservar pelo WeLoc</p>
        <h2 id="t-ben" className="h3 mb-4">Menos mensagem no WhatsApp, mais tempo no evento</h2>
        <div className="row g-3">
          {BENEFICIOS.map(([icone, titulo, texto]) => (
            <div key={titulo} className="col-sm-6 col-lg-4">
              <div className="beneficio"><span className="kpi-icone"><Icone nome={icone} tamanho={22} /></span>
                <div><h3 className="h6 fw-bold mb-1">{titulo}</h3><p className="small apagado m-0">{texto}</p></div></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Tabela de comparação; o menor custo por pessoa é marcado dentro de cada forma de cobrança (hora × diária). */
export function Comparativo() {
  const porPessoa = (e) => e.preco / e.capacidade;
  const menor = (u) => Math.min(...PALMAS.filter((e) => e.unidade === u).map(porPessoa));
  const maior = Math.max(...PALMAS.map((e) => e.preco));
  return (
    <section className="container py-5" aria-labelledby="t-comp">
      <p className="sobretitulo mb-2">Compare antes de reservar</p>
      <h2 id="t-comp" className="h3 mb-4">Preços e espaços em Palmas, lado a lado</h2>
      <div className="table-responsive comparativo">
        <table className="table tabela-painel align-middle m-0">
          <thead><tr><th scope="col">Espaço</th><th scope="col">Tipo</th><th scope="col">Região</th><th scope="col" className="text-end">Pessoas</th>
            <th scope="col">A partir de</th><th scope="col" className="text-end">Por pessoa</th></tr></thead>
          <tbody>
            {PALMAS.map((e) => (
              <tr key={e.nome}>
                <td style={{ minWidth: 200 }}><Link to={busca(e.nome)} className="fw-bold text-dark">{e.nome}</Link><small className="d-block apagado">{e.local}</small></td>
                <td>{e.tipo}</td><td className="text-nowrap">{e.bairro}</td><td className="text-end tabular">{e.capacidade}</td>
                <td style={{ minWidth: 150 }}><strong className="tabular text-dark">{dinheiro(e.preco)}</strong><small className="apagado">/{e.unidade}</small>
                  <div className="barra-progresso"><span style={{ width: `${(e.preco / maior) * 100}%` }} /></div></td>
                <td className="text-end text-nowrap tabular">{dinheiro(porPessoa(e))}<small className="apagado">/{e.unidade}</small>
                  {porPessoa(e) === menor(e.unidade) && <span className="selo selo-ok d-block mt-1">Melhor por pessoa</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small apagado mt-2">Valores aproximados, pesquisados em novembro de 2026. O preço final de cada horário aparece na página do espaço, antes de pagar.</p>
    </section>
  );
}
