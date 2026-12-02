import { z } from 'zod';
import { cnpjValido, normalizarCnpj } from '../../lib/documentos.js';
import { prisma } from '../../lib/prisma.js';
import { assinar } from '../../lib/autenticar.js';
import { conflito } from '../../lib/erros.js';
import { criarRotas } from '../../lib/rota.js';
import { aceiteTermos, cpf, email, nome, senha, telefone } from '../../lib/campos.js';
import { TERMOS_VERSAO, enviarConfirmacao, gerarHash, verificarDisponibilidade } from '../auth/conta.js';
import { dadosEmpresa } from './empresa.js';
import { notificar } from '../notificacoes.js';

/** RF01: empresa nasce pendente e quem cadastra vira o gestor principal. */
export async function cadastrar({ responsavel, aceite_termos: _aceite, ...empresa }) {
  if (await prisma.empresa.findUnique({ where: { cnpj: empresa.cnpj }, select: { id: true } })) {
    throw conflito('cnpj_em_uso', 'CNPJ já cadastrado');
  }
  await verificarDisponibilidade(prisma, responsavel);
  const senha_hash = await gerarHash(responsavel.senha);
  const agora = new Date();

  const { usuario, criada } = await prisma.$transaction(async (tx) => {
    const criada = await tx.empresa.create({ data: empresa, select: { id: true, nome_fantasia: true, status: true } });
    const usuario = await tx.usuario.create({
      data: {
        nome: responsavel.nome,
        cpf: responsavel.cpf,
        email: responsavel.email,
        telefone: responsavel.telefone,
        senha_hash,
        tipo: 'membro',
        termos_versao: TERMOS_VERSAO,
        termos_aceitos_em: agora,
        membro: { create: { empresa_id: criada.id, perfil: 'gestor' } },
      },
      select: { id: true, nome: true, email: true },
    });
    return { usuario, criada };
  });

  await enviarConfirmacao(prisma, usuario);
  await notificar({ tipo: 'admin' }, {
    tipo: 'empresa_pendente', titulo: 'Empresa aguardando aprovação', mensagem: `${criada.nome_fantasia} se cadastrou e aguarda aprovação.`, link: `/admin/empresas/${criada.id}`,
  });
  return { empresa: criada, token: assinar(usuario.id, senha_hash), usuario: { id: usuario.id, nome: usuario.nome, tipo: 'membro', perfil: 'gestor' } };
}

const s = {
  cadastro: z.strictObject({
    cnpj: z.string().transform(normalizarCnpj).refine(cnpjValido, 'CNPJ inválido'),
    ...dadosEmpresa,
    responsavel: z.strictObject({ nome, cpf, email, telefone, senha }),
    aceite_termos: aceiteTermos,
  }),
};

const r = criarRotas('', 'Empresa');

r.post('/empresas', { resumo: 'Cadastro de empresa locadora (fica pendente) e do gestor principal', corpo: s.cadastro }, async (req) => ({
  data: await cadastrar(req.corpo),
}));

export default r;
