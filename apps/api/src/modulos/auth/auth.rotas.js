import { criarRotas } from '../../lib/rota.js';
import * as s from './auth.schemas.js';
import * as servico from './auth.servico.js';

const r = criarRotas('/auth', 'Autenticação');

r.post('/cadastro', { resumo: 'Cadastro de cliente pessoa física', corpo: s.cadastro }, async (req) => ({ data: await servico.cadastrar(req.corpo) }));

r.post('/login', { resumo: 'Login (bloqueia após 5 tentativas)', corpo: s.login, status: 200 }, async (req) => ({ data: await servico.entrar(req.corpo) }));

r.post('/verificar-email', { resumo: 'Confirma o e-mail pelo token do link', corpo: s.verificarEmail, status: 204 }, (req) => servico.verificarEmail(req.corpo));

r.post('/esqueci-senha', { resumo: 'Envia link de redefinição (sempre responde sucesso)', corpo: s.esqueciSenha, status: 204 }, (req) => servico.esqueciSenha(req.corpo));

r.post('/redefinir-senha', { resumo: 'Define nova senha pelo token do link', corpo: s.redefinirSenha, status: 204 }, (req) => servico.redefinirSenha(req.corpo));

r.get('/eu', { resumo: 'Usuário logado', perfis: [] }, async (req) => ({ data: await servico.perfil(req.usuario) }));

export default r;
