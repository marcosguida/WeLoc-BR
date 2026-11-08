-- Faturas da assinatura e cancelamento no fim do período
CREATE TYPE "status_fatura" AS ENUM ('aberta', 'paga', 'cancelada');

ALTER TABLE "assinatura_empresa" ADD COLUMN "cancela_em" TIMESTAMPTZ(3), ADD COLUMN "cancelamento_motivo" TEXT;

CREATE TABLE "fatura_assinatura" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "assinatura_id" UUID NOT NULL,
    "plano_nome" TEXT NOT NULL,
    "valor_centavos" INTEGER NOT NULL,
    "vencimento" TIMESTAMPTZ(3) NOT NULL,
    "periodo_fim" TIMESTAMPTZ(3) NOT NULL,
    "status" "status_fatura" NOT NULL DEFAULT 'aberta',
    "pago_em" TIMESTAMPTZ(3),
    "gateway_cobranca_id" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "fatura_assinatura_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "fatura_assinatura_valor_positivo" CHECK ("valor_centavos" >= 0)
);

CREATE UNIQUE INDEX "fatura_assinatura_gateway_cobranca_id_key" ON "fatura_assinatura"("gateway_cobranca_id");
CREATE UNIQUE INDEX "fatura_assinatura_assinatura_id_vencimento_key" ON "fatura_assinatura"("assinatura_id", "vencimento");

ALTER TABLE "fatura_assinatura" ADD CONSTRAINT "fatura_assinatura_assinatura_id_fkey"
  FOREIGN KEY ("assinatura_id") REFERENCES "assinatura_empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- toda tabela nova com RLS ligado e sem acesso pela Data API
ALTER TABLE "fatura_assinatura" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "fatura_assinatura" FROM anon, authenticated;
