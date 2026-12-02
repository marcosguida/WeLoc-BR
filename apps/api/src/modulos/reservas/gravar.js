import { z } from 'zod';
import { randomInt } from 'node:crypto';
import { prisma } from '../../lib/prisma.js';
import { ErroApi } from '../../lib/erros.js';
import { hora } from '../../lib/campos.js';
import { livres } from '../publico/horarios.js';
import { ocupacao } from './ocupacao.js';
import { aplicarRegras } from './regras.js';
import { percentualFiel } from '../fidelidade.js';

export const PRE_RESERVA_MIN = 30; // RN02

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem 0/O e 1/I, para ditar por telefone

const novoCodigo = () => Array.from({ length: 8 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');

const MSG_OCUPADO = 'Esse horário acabou de ser ocupado. Escolha outro.';

export const violouExclusao = (e) => /23P01|reserva_sem_sobreposicao/.test(`${e?.message} ${JSON.stringify(e?.meta ?? {})}`);

/** Campos do pedido, iguais na vitrine e no balcão. Valores não entram: o servidor calcula (RN03). */
export const pedido = (extra) =>
  z
    .strictObject({
      espaco_id: z.uuid(),
      data: z.iso.date().meta({ description: 'YYYY-MM-DD no fuso de Palmas' }),
      modalidade: z.enum(['hora', 'periodo', 'diaria']).default('hora'),
      inicio: hora.optional(),
      fim: hora.optional(),
      convidados: z.number().int().min(1).max(10000),
      observacoes: z.string().trim().max(500).optional(),
      ...extra,
    })
    .refine((r) => (r.modalidade === 'diaria' ? !r.inicio && !r.fim : r.inicio && r.fim && r.inicio < r.fim), {
      message: 'Hora e período exigem inicio < fim; diária não tem horário (ocupa o dia de funcionamento)',
    });

/**
 * Aplica as regras (RN03, RN05), confere conflitos (RN01) e grava a reserva.
 * opcoes: { status, expiraEm, origem, pagoNoLocal, recorrenciaId } — pagoNoLocal registra o pagamento integral recebido pela empresa (RN04).
 */
export async function gravar(espaco, clienteId, d, { status, expiraEm = null, origem = 'vitrine', pagoNoLocal = false, recorrenciaId = null }) {
  const { inicio, termino, total, sinal, desconto } = aplicarRegras(espaco, d, await percentualFiel(espaco.empresa, clienteId));
  const fimBloqueio = new Date(termino.getTime() + espaco.intervalo_preparo * 60e3);
  const politica = espaco.politica ? JSON.stringify(espaco.politica) : null;

  try {
    const [reserva] = await prisma.$transaction(async (tx) => {
      // A rotina de expiração também faz isto; aqui o horário de uma pré-reserva vencida é liberado na hora.
      await tx.$executeRaw`
        UPDATE reserva SET status = 'expirada', atualizado_em = now()
         WHERE espaco_id = ${espaco.id}::uuid AND status IN ('pre_reserva', 'aguardando_aprovacao') AND expira_em <= now()`;
      // bloqueios só são vistos aqui; reservas, também pela restrição do banco, que resolve a corrida
      if ((await ocupacao(tx, espaco.id, espaco.intervalo_preparo, inicio, termino)).length) throw new ErroApi(409, 'horario_ocupado', MSG_OCUPADO);
      const linhas = await tx.$queryRaw`
        INSERT INTO reserva (codigo, espaco_id, cliente_id, recorrencia_id, periodo, periodo_bloqueio, convidados, status,
                             valor_total_centavos, valor_sinal_centavos, desconto_centavos, origem, expira_em, observacoes, politica_cancelamento)
        VALUES (${novoCodigo()}, ${espaco.id}::uuid, ${clienteId}::uuid, ${recorrenciaId}::uuid,
                tstzrange(${inicio}::timestamptz, ${termino}::timestamptz), tstzrange(${inicio}::timestamptz, ${fimBloqueio}::timestamptz),
                ${d.convidados}, ${status}::status_reserva, ${total}, ${sinal}, ${desconto}, ${origem}::origem_reserva, ${expiraEm}::timestamptz,
                ${d.observacoes ?? null}, ${politica}::jsonb)
        RETURNING id, codigo, status, lower(periodo) AS inicio, upper(periodo) AS fim, convidados, origem,
                  valor_total_centavos, valor_sinal_centavos, desconto_centavos, expira_em`;
      if (pagoNoLocal) {
        await tx.pagamento.create({
          data: { reserva_id: linhas[0].id, tipo: 'integral', metodo: 'local', status: 'aprovado', valor_centavos: total, pago_em: new Date() },
        });
      }
      return linhas;
    });
    return {
      ...reserva,
      saldo_centavos: reserva.valor_total_centavos - reserva.valor_sinal_centavos,
      espaco: { id: espaco.id, nome: espaco.nome },
      politica_cancelamento: espaco.politica,
    };
  } catch (e) {
    if (e.codigo !== 'horario_ocupado' && !violouExclusao(e)) throw e;
    // UC03 5a: avisa e sugere os horários livres do mesmo dia
    const [{ livres: sugestoes }] = await livres(espaco, d.data, d.data);
    throw new ErroApi(409, 'horario_ocupado', MSG_OCUPADO, { livres: sugestoes });
  }
}
