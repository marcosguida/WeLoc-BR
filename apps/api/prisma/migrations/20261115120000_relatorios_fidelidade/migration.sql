-- Cliente Fiel (desconto por reservas concluídas) e eventos de uso para as estatísticas do admin
ALTER TABLE "empresa" ADD COLUMN "fidelidade_percentual" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "fidelidade_minimo" INTEGER NOT NULL DEFAULT 3,
  ADD CONSTRAINT "empresa_fidelidade_check" CHECK ("fidelidade_percentual" BETWEEN 0 AND 30 AND "fidelidade_minimo" BETWEEN 1 AND 20);
ALTER TABLE "reserva" ADD COLUMN "desconto_centavos" INTEGER NOT NULL DEFAULT 0,
  ADD CONSTRAINT "reserva_desconto_check" CHECK ("desconto_centavos" >= 0);

CREATE TYPE "tipo_evento" AS ENUM ('login', 'busca', 'visita_espaco');

CREATE TABLE "evento_uso" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tipo" "tipo_evento" NOT NULL,
    "usuario_id" UUID,
    "espaco_id" UUID,
    "regiao" TEXT,
    "categoria_id" UUID,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "evento_uso_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "evento_uso_tipo_criado_em_idx" ON "evento_uso"("tipo", "criado_em");
CREATE INDEX "evento_uso_espaco_id_idx" ON "evento_uso"("espaco_id");

ALTER TABLE "evento_uso" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "evento_uso" FROM anon, authenticated;
