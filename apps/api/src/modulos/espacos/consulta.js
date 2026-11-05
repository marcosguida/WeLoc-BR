import { z } from 'zod';
import { paginacao, meta, pular } from '../../lib/paginacao.js';
import { prisma } from '../../lib/prisma.js';
import { urlPublica } from '../../lib/storage.js';
import { criarRotas } from '../../lib/rota.js';
import { params } from '../../lib/campos.js';
import { exigirEspaco, filtroEspacos } from './acesso.js';
import { resumo } from './cadastro.js';
import { formatarHorario } from './horarios.js';
import { formatarTarifa } from './tarifas.js';

export async function listar(usuario, pag) {
  const where = filtroEspacos(usuario);
  const [data, total] = await Promise.all([
    prisma.espaco.findMany({ where, select: resumo, orderBy: { nome: 'asc' }, ...pular(pag) }),
    prisma.espaco.count({ where }),
  ]);
  return { data, meta: meta(pag, total) };
}

export async function obter(usuario, id) {
  await exigirEspaco(prisma, usuario, id);
  const e = await prisma.espaco.findUnique({
    where: { id },
    include: {
      categoria: { select: { id: true, nome: true } },
      fotos: { select: { id: true, caminho: true, ordem: true }, orderBy: { ordem: 'asc' } },
      horarios: { select: { id: true, dia_semana: true, abre: true, fecha: true }, orderBy: [{ dia_semana: 'asc' }, { abre: 'asc' }] },
      tarifas: { orderBy: [{ dia_semana: 'asc' }, { inicio: 'asc' }] },
    },
  });
  return {
    ...e,
    fotos: e.fotos.map((f) => ({ ...f, url: urlPublica(f.caminho) })),
    horarios: e.horarios.map(formatarHorario),
    tarifas: e.tarifas.map(formatarTarifa),
  };
}

const s = {
  listar: z.strictObject({ ...paginacao }),
};

const r = criarRotas('/espacos', 'Espaços');
const painel = ['gestor', 'atendente'];

r.get('/', { resumo: 'Lista os espaços da empresa', perfis: painel, query: s.listar }, (req) => listar(req.usuario, req.consulta));

r.get('/:id', { resumo: 'Detalhe do espaço com fotos, horários e tarifas', perfis: painel, params }, async (req) => ({
  data: await obter(req.usuario, req.parametros.id),
}));

export default r;
