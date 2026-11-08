-- Documentos da empresa para conferência pelo admin
CREATE TYPE "tipo_documento" AS ENUM ('cartao_cnpj', 'contrato_social', 'comprovante_endereco', 'documento_responsavel', 'alvara', 'outro');
CREATE TYPE "status_documento" AS ENUM ('pendente', 'aprovado', 'recusado');

CREATE TABLE "documento_empresa" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "empresa_id" UUID NOT NULL,
    "tipo" "tipo_documento" NOT NULL,
    "nome_arquivo" TEXT NOT NULL,
    "caminho" TEXT NOT NULL,
    "status" "status_documento" NOT NULL DEFAULT 'pendente',
    "observacao" TEXT,
    "enviado_por" UUID,
    "analisado_por" UUID,
    "analisado_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "documento_empresa_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "documento_empresa_caminho_key" ON "documento_empresa"("caminho");
CREATE INDEX "documento_empresa_empresa_id_idx" ON "documento_empresa"("empresa_id");
CREATE INDEX "documento_empresa_status_idx" ON "documento_empresa"("status");
ALTER TABLE "documento_empresa" ADD CONSTRAINT "documento_empresa_empresa_id_fkey"
  FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "documento_empresa" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "documento_empresa" FROM anon, authenticated;
