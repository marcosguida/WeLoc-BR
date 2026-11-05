-- AlterTable
ALTER TABLE "reserva" ADD COLUMN     "observacoes" VARCHAR(500),
ADD COLUMN     "politica_cancelamento" JSONB;

-- manual: a reserva em uso (check-in feito) continua ocupando o horário
ALTER TABLE "reserva" DROP CONSTRAINT "reserva_sem_sobreposicao";
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_sem_sobreposicao"
  EXCLUDE USING gist ("espaco_id" WITH =, "periodo_bloqueio" WITH &&)
  WHERE ("status" IN ('pre_reserva', 'aguardando_aprovacao', 'confirmada', 'em_uso'));
