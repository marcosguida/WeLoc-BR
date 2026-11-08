import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import './estilos/main.scss';
import { ProvedorSessao } from './sessao.jsx';
import { ExigirLogin, Layout } from './componentes/Layout.jsx';
import Inicio from './paginas/Inicio.jsx';
import Buscar from './paginas/Buscar.jsx';
import Espaco from './paginas/Espaco.jsx';
import Cadastro from './paginas/Cadastro.jsx';
import ParaEmpresas from './paginas/ParaEmpresas.jsx';
import MinhasReservas from './paginas/MinhasReservas.jsx';
import DetalheReserva from './paginas/DetalheReserva.jsx';
import Notificacoes from './paginas/Notificacoes.jsx';
import Perfil from './paginas/Perfil.jsx';
import { ConfirmarEmail, Entrar, EsqueciSenha, RedefinirSenha } from './paginas/Conta.jsx';
import { ComoFunciona, Contato, NaoEncontrada, QuemSomos } from './paginas/Institucionais.jsx';

createRoot(document.getElementById('raiz')).render(
  <StrictMode>
    <ProvedorSessao>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Inicio />} />
            <Route path="buscar" element={<Buscar />} />
            <Route path="espacos/:id" element={<Espaco />} />
            <Route path="para-empresas" element={<ParaEmpresas />} />
            <Route path="como-funciona" element={<ComoFunciona />} />
            <Route path="quem-somos" element={<QuemSomos />} />
            <Route path="contato" element={<Contato />} />
            <Route path="entrar" element={<Entrar />} />
            <Route path="cadastro" element={<Cadastro />} />
            <Route path="esqueci-senha" element={<EsqueciSenha />} />
            <Route path="redefinir-senha" element={<RedefinirSenha />} />
            <Route path="confirmar-email" element={<ConfirmarEmail />} />
            <Route element={<ExigirLogin />}>
              <Route path="notificacoes" element={<Notificacoes />} />
              <Route path="perfil" element={<Perfil />} />
            </Route>
            <Route element={<ExigirLogin tipo="cliente" />}>
              <Route path="minhas-reservas" element={<MinhasReservas />} />
              <Route path="minhas-reservas/:codigo" element={<DetalheReserva />} />
            </Route>
            <Route path="*" element={<NaoEncontrada />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ProvedorSessao>
  </StrictMode>,
);
