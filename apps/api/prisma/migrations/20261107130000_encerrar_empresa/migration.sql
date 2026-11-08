-- Encerramento da conta da empresa e recontratação do plano
ALTER TYPE "status_empresa" ADD VALUE 'encerrada';
ALTER TABLE "empresa" ADD COLUMN "encerrada_em" TIMESTAMPTZ(3);
ALTER TABLE "assinatura_empresa" ADD COLUMN "cobranca_desde" TIMESTAMPTZ(3);
