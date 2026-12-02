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
import { Painel, VisaoGeral } from './paginas/painel/Painel.jsx';
import Reservas from './paginas/painel/Reservas.jsx';
import Espacos, { EditarEspaco } from './paginas/painel/Espacos.jsx';
import { Empresa, Equipe } from './paginas/painel/Gestao.jsx';
import Faturas from './paginas/painel/Faturas.jsx';
import Planos from './paginas/painel/Planos.jsx';
import Comprovante from './paginas/painel/Comprovante.jsx';
import Operacao from './paginas/painel/Operacao.jsx';
import Relatorios from './paginas/painel/Relatorios.jsx';
import ReciboReserva from './paginas/ReciboReserva.jsx';
import Comportamento from './paginas/admin/Comportamento.jsx';
import Admin, { AreaAdministracao } from './paginas/admin/Admin.jsx';
import VisaoAdmin from './paginas/admin/Visao.jsx';
import FinanceiroAdmin from './paginas/admin/Financeiro.jsx';
import ClientesAdmin from './paginas/admin/Clientes.jsx';
import DocumentosAdmin from './paginas/admin/Documentos.jsx';
import Privacidade from './paginas/Privacidade.jsx';
import Termos from './paginas/Termos.jsx';
import RelatorioReservas from './paginas/RelatorioReservas.jsx';
import { Avaliacoes, Financeiro } from './paginas/painel/Resultados.jsx';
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
            <Route path="privacidade" element={<Privacidade />} />
            <Route path="termos" element={<Termos />} />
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
              <Route path="minhas-reservas/extrato" element={<RelatorioReservas cliente />} />
              <Route path="minhas-reservas/:codigo" element={<DetalheReserva />} />
              <Route path="minhas-reservas/:codigo/recibo" element={<ReciboReserva />} />
            </Route>
            <Route path="*" element={<NaoEncontrada />} />
          </Route>
          <Route element={<ExigirLogin tipo="membro" />}>
            <Route path="painel" element={<Painel />}>
              <Route index element={<VisaoGeral />} />
              <Route path="reservas" element={<Reservas />} />
              <Route path="reservas/:id" element={<Reservas />} />
              <Route path="reservas/:id/recibo" element={<ReciboReserva />} />
              <Route path="operacao" element={<Operacao />} />
              <Route path="relatorios" element={<Relatorios />} />
              <Route path="relatorios/reservas" element={<RelatorioReservas />} />
              <Route path="financeiro" element={<Financeiro />} />
              <Route path="avaliacoes" element={<Avaliacoes />} />
              <Route path="espacos" element={<Espacos />} />
              <Route path="espacos/:id" element={<EditarEspaco />} />
              <Route path="equipe" element={<Equipe />} />
              <Route path="empresa" element={<Empresa />} />
              <Route path="faturas" element={<Faturas />} />
              <Route path="faturas/:id" element={<Comprovante />} />
              <Route path="planos" element={<Planos />} />
              <Route path="notificacoes" element={<Notificacoes />} />
            </Route>
          </Route>
          <Route element={<ExigirLogin tipo="admin" />}>
            <Route path="admin" element={<AreaAdministracao />}>
              <Route index element={<VisaoAdmin />} />
              <Route path="financeiro" element={<FinanceiroAdmin />} />
              <Route path="comportamento" element={<Comportamento />} />
              <Route path="empresas" element={<Admin />} />
              <Route path="empresas/:id" element={<Admin />} />
              <Route path="clientes" element={<ClientesAdmin />} />
              <Route path="clientes/:id" element={<ClientesAdmin />} />
              <Route path="documentos" element={<DocumentosAdmin />} />
              <Route path="notificacoes" element={<Notificacoes />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </ProvedorSessao>
  </StrictMode>,
);
