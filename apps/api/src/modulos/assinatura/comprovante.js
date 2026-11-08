import { prisma } from '../../lib/prisma.js';
import { naoEncontrado } from '../../lib/erros.js';
import { criarRotas } from '../../lib/rota.js';
import { params } from '../../lib/campos.js';

/** Dados para a fatura/comprovante impresso. Fatura de outra empresa responde 404. */
export async function comprovante(empresaId, id) {
  const f = await prisma.fatura_assinatura.findFirst({
    where: { id, assinatura: { empresa_id: empresaId } },
    select: {
      id: true, plano_nome: true, valor_centavos: true, vencimento: true, periodo_fim: true, status: true, pago_em: true, criado_em: true,
      assinatura: { select: { empresa: { select: { razao_social: true, nome_fantasia: true, cnpj: true, endereco: true, cep: true, email: true } } } },
    },
  });
  if (!f) throw naoEncontrado('Fatura');
  const { assinatura, ...fatura } = f;
  return { ...fatura, situacao: f.status === 'aberta' && f.vencimento < new Date() ? 'vencida' : f.status, numero: f.id.slice(0, 8).toUpperCase(), empresa: assinatura.empresa };
}

const r = criarRotas('/assinatura', 'Assinatura');

r.get('/faturas/:id', { resumo: 'Fatura ou comprovante de pagamento de uma cobrança', perfis: ['gestor'], params }, async (req) => ({
  data: await comprovante(req.usuario.empresaId, req.parametros.id),
}));

export default r;
