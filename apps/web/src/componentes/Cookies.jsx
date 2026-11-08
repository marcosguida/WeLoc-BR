import { useEffect, useState } from 'react';
import { Link } from 'react-router';

const NOME = 'weloc_cookies';
const FONTE = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600;700&display=swap';

const ler = () => document.cookie.match(/(?:^|; )weloc_cookies=(aceitos|recusados)/)?.[1];

/** O login usa só armazenamento essencial. O opcional é a fonte do Google, que envia o IP ao Google: só carrega com aceite. */
function aplicar(escolha) {
  const atual = document.getElementById('fonte-google');
  if (escolha === 'aceitos' && !atual) document.head.append(Object.assign(document.createElement('link'), { id: 'fonte-google', rel: 'stylesheet', href: FONTE }));
  if (escolha !== 'aceitos') atual?.remove();
}

export const abrirCookies = () => window.dispatchEvent(new Event('weloc:cookies'));

export function AvisoCookies() {
  const [escolha, setEscolha] = useState(ler);
  const [aberto, setAberto] = useState(!escolha);
  useEffect(() => aplicar(escolha), [escolha]);
  useEffect(() => {
    const abrir = () => setAberto(true);
    window.addEventListener('weloc:cookies', abrir);
    return () => window.removeEventListener('weloc:cookies', abrir);
  }, []);

  function decidir(valor) {
    document.cookie = `${NOME}=${valor}; max-age=${60 * 60 * 24 * 365}; path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    setEscolha(valor);
    setAberto(false);
  }

  if (!aberto) return null;
  return (
    <section className="aviso-cookies" role="dialog" aria-labelledby="t-cookies" aria-live="polite">
      <h2 id="t-cookies" className="h6 mb-2">Cookies e privacidade</h2>
      <p className="small mb-3">
        Usamos armazenamento essencial para manter você conectado. Com o seu aceite, também carregamos a fonte do site pelo Google Fonts,
        que recebe o seu endereço IP. Recusar não muda nenhuma função. <Link to="/privacidade#cookies">Saiba mais</Link>.
        {escolha && <> Escolha atual: <strong>{escolha}</strong>.</>}
      </p>
      <div className="d-flex gap-2 justify-content-end">
        <button type="button" className="btn btn-secondary" onClick={() => decidir('recusados')}>Recusar</button>
        <button type="button" className="btn btn-primary" onClick={() => decidir('aceitos')}>Aceitar</button>
      </div>
    </section>
  );
}
