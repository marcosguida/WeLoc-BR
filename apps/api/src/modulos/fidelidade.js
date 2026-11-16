import { prisma } from '../lib/prisma.js';
import { criarRotas } from '../lib/rota.js';

/**
 * Cliente Fiel: a empresa escolhe um desconto (0 = desligado) que o cliente ganha em toda reserva
 * depois de `fidelidade_minimo` reservas concluídas em qualquer espaço dela.
 */
export async function percentualFiel(empresa, clienteId) {
  if (!empresa?.fidelidade_percentual) return 0;
  const concluidas = await prisma.reserva.count({ where: { cliente_id: clienteId, status: 'concluida', espaco: { empresa_id: empresa.id } } });
  return concluidas >= empresa.fidelidade_minimo ? empresa.fidelidade_percentual : 0;
}

/** Progresso do cliente nos programas das empresas onde já reservou. */
export async function meusProgramas(clienteId) {
  const linhas = await prisma.$queryRaw`
    SELECT emp.id, emp.nome_fantasia, emp.fidelidade_percentual AS percentual, emp.fidelidade_minimo AS minimo,
           (count(*) FILTER (WHERE r.status = 'concluida'))::int AS concluidas
      FROM reserva r JOIN espaco e ON e.id = r.espaco_id JOIN empresa emp ON emp.id = e.empresa_id
     WHERE r.cliente_id = ${clienteId}::uuid AND emp.fidelidade_percentual > 0
     GROUP BY emp.id ORDER BY emp.nome_fantasia`;
  return linhas.map((l) => ({ ...l, ativo: l.concluidas >= l.minimo, faltam: Math.max(0, l.minimo - l.concluidas) }));
}

const r = criarRotas('/eu/fidelidade', 'Minhas reservas');

r.get('/', { resumo: 'Cliente Fiel: meu progresso e desconto em cada empresa', perfis: ['cliente'] }, async (req) => ({ data: await meusProgramas(req.usuario.id) }));

export default r;
