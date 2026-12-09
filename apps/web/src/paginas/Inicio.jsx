import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api, useCategorias } from '../api.js';
import { Calendario, Seletor, SeletorHora } from '../componentes/Seletor.jsx';
import { CardEspaco } from '../componentes/CardEspaco.jsx';
import { Beneficios, Celular, CarrosselArte, Comparativo, Formas } from '../componentes/VitrinePalmas.jsx';

export function FormBusca({ categorias, inicial = {} }) {
  const navegar = useNavigate();
  const [erro, setErro] = useState('');
  function buscar(ev) {
    ev.preventDefault();
    const campos = [...new FormData(ev.target)].filter(([, v]) => v);
    // a API só aceita o filtro de horário com os três juntos
    const horario = ['data', 'inicio', 'fim'].filter((c) => campos.some(([k]) => k === c));
    if (horario.length && horario.length < 3) return setErro('Para filtrar por horário, preencha Data, Das e Até.');
    setErro('');
    navegar(`/buscar?${new URLSearchParams(campos)}`);
  }
  return (
    <form className="busca p-3 row g-2 align-items-end" onSubmit={buscar} role="search">
      <div className="col-12"><label className="form-label" htmlFor="b-q">O que você procura?</label>
        <input id="b-q" name="q" type="search" minLength={2} maxLength={60} className="form-control" defaultValue={inicial.q}
          placeholder="Nome do espaço ou bairro, ex.: quadra, Taquaralto" /></div>
      <div className="col-12 col-md-3"><label className="form-label" htmlFor="b-cat">Categoria</label>
        <Seletor id="b-cat" name="categoria_id" defaultValue={inicial.categoria_id ?? ''}
          opcoes={[{ valor: '', rotulo: 'Todas' }, ...categorias.map((c) => ({ valor: c.id, rotulo: c.nome }))]} /></div>
      <div className="col-12 col-md-2"><label className="form-label" htmlFor="b-data">Data</label>
        <Calendario id="b-data" name="data" defaultValue={inicial.data} /></div>
      <div className="col-6 col-md-2"><label className="form-label" htmlFor="b-ini">Das</label>
        <SeletorHora id="b-ini" name="inicio" defaultValue={inicial.inicio} /></div>
      <div className="col-6 col-md-2"><label className="form-label" htmlFor="b-fim">Até</label>
        <SeletorHora id="b-fim" name="fim" defaultValue={inicial.fim} /></div>
      <div className="col-6 col-md-1"><label className="form-label" htmlFor="b-cap">Pessoas</label>
        <input id="b-cap" name="capacidade" type="number" min="1" inputMode="numeric" className="form-control" defaultValue={inicial.capacidade} /></div>
      <div className="col-6 col-md-2"><button className="btn btn-primary w-100">Buscar</button></div>
      {erro && <div className="col-12"><p role="alert" className="text-danger mb-0">{erro}</p></div>}
    </form>
  );
}

const iniciais = (nome) => nome.split(' ').filter((p) => p.length > 2).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

/** Faixa contínua com as empresas reais da vitrine. A lista é repetida para o loop não ter emenda. */
function FaixaParceiros({ parceiros }) {
  if (!parceiros.length) return null;
  const volta = Array.from({ length: Math.ceil(8 / parceiros.length) }, () => parceiros).flat();
  return (
    <section className="faixa-parceiros container" aria-labelledby="t-parc">
      <h2 id="t-parc" className="sobretitulo text-center mb-3">Quem já recebe reservas pelo WeLoc</h2>
      <ul className="visually-hidden">{parceiros.map((p) => <li key={p.id}>{p.nome_fantasia}</li>)}</ul>
      <div className="trilho" aria-hidden="true">
        {[...volta, ...volta].map((p, i) => (
          <span key={i} className="marca"><span className="monograma">{iniciais(p.nome_fantasia)}</span>{p.nome_fantasia}</span>
        ))}
      </div>
    </section>
  );
}

export default function Inicio() {
  const categorias = useCategorias();
  const [destaques, setDestaques] = useState([]);
  const [parceiros, setParceiros] = useState([]);
  const trilho = useRef(null);
  const rolar = (dir) => trilho.current.scrollBy({ left: dir * trilho.current.clientWidth, behavior: 'smooth' });
  useEffect(() => {
    api('/publico/parceiros').then((r) => setParceiros(r.data)).catch(() => {});
    api('/publico/espacos', { consulta: { limite: 9 } }).then((r) => setDestaques(r.data)).catch(() => {});
  }, []);

  return (
    <>
      <section className="hero-foto" style={{ '--foto': 'url(/fotos/futsal.jpg)' }}>
        <Formas />
        <div className="container text-center py-5">
          <p className="sobretitulo-claro mb-3">Bem-vindo ao <strong>WeLoc BR</strong></p>
          <h1 className="display-xl mb-3 mx-auto" style={{ maxWidth: 820 }}>Reserve o espaço <em>certo</em> em Palmas, em poucos cliques</h1>
          <p className="fs-5 mb-4 mx-auto" style={{ maxWidth: 640 }}>Quadras, salões e salas com horário livre na hora e preço fechado antes de pagar.</p>
          <div className="d-flex flex-wrap gap-2 justify-content-center">
            <Link to="/buscar" className="btn btn-lima">Ver espaços →</Link>
            <Link to="/para-empresas" className="btn btn-vazado">Tenho um espaço</Link>
          </div>
        </div>
      </section>
      <div className="container"><div className="busca-flutuante"><FormBusca categorias={categorias} /></div></div>
      <FaixaParceiros parceiros={parceiros} />
      <CarrosselArte />

      <div className="container py-5">
        <section className="secao-menta p-4 p-md-5 mb-5" aria-labelledby="t-cat">
          <h2 id="t-cat" className="h3 mb-4">O que você procura?</h2>
          <div className="row g-3">
            {categorias.map((c) => (
              <div key={c.id} className="col-6 col-md-3">
                <Link to={`/buscar?categoria_id=${c.id}`} className="d-block bg-white rounded-4 p-3 h-100 text-decoration-none">
                  <strong className="text-dark">{c.nome}</strong> <span aria-hidden="true">↗</span>
                </Link>
              </div>
            ))}
          </div>
        </section>

        {destaques.length > 0 && (
          <section aria-labelledby="t-dest">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 id="t-dest" className="h3 m-0">Espaços em Palmas</h2>
              <Link to="/buscar" className="btn btn-contorno">Ver todos</Link>
            </div>
            <div className="position-relative">
              <div className="carrossel" ref={trilho}>{destaques.map((e) => <div key={e.id}><CardEspaco espaco={e} /></div>)}</div>
              <button type="button" className="seta-carrossel anterior" aria-label="Espaços anteriores" onClick={() => rolar(-1)}>‹</button>
              <button type="button" className="seta-carrossel proxima" aria-label="Próximos espaços" onClick={() => rolar(1)}>›</button>
            </div>
          </section>
        )}
      </div>
      <Beneficios />
      <Celular />
      <Comparativo />
    </>
  );
}
