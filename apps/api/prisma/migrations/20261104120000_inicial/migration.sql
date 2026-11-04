-- Migração inicial: gerada pelo Prisma e editada à mão (seções marcadas "manual").

-- manual: necessário para combinar "espaco_id WITH =" com "periodo_bloqueio WITH &&" no mesmo índice GiST
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "status_empresa" AS ENUM ('pendente', 'aprovada', 'suspensa');

-- CreateEnum
CREATE TYPE "tipo_usuario" AS ENUM ('cliente', 'membro', 'admin');

-- CreateEnum
CREATE TYPE "perfil_membro" AS ENUM ('gestor', 'atendente');

-- CreateEnum
CREATE TYPE "status_assinatura" AS ENUM ('em_teste', 'ativa', 'inadimplente', 'cancelada');

-- CreateEnum
CREATE TYPE "modalidade_tarifa" AS ENUM ('hora', 'periodo', 'diaria');

-- CreateEnum
CREATE TYPE "status_reserva" AS ENUM ('pre_reserva', 'aguardando_aprovacao', 'confirmada', 'em_uso', 'concluida', 'cancelada', 'expirada', 'nao_compareceu');

-- CreateEnum
CREATE TYPE "origem_reserva" AS ENUM ('vitrine', 'painel', 'recorrencia');

-- CreateEnum
CREATE TYPE "frequencia_recorrencia" AS ENUM ('semanal', 'quinzenal', 'mensal');

-- CreateEnum
CREATE TYPE "tipo_pagamento" AS ENUM ('sinal', 'integral', 'restante');

-- CreateEnum
CREATE TYPE "metodo_pagamento" AS ENUM ('pix', 'boleto', 'cartao', 'local');

-- CreateEnum
CREATE TYPE "status_pagamento" AS ENUM ('pendente', 'aprovado', 'recusado', 'estornado', 'cancelado');

-- CreateEnum
CREATE TYPE "status_reembolso" AS ENUM ('pendente', 'processado', 'falhou');

-- CreateEnum
CREATE TYPE "tipo_lancamento" AS ENUM ('receita', 'comissao', 'taxa_gateway', 'reembolso', 'mensalidade');

-- CreateEnum
CREATE TYPE "canal_mensagem" AS ENUM ('email', 'whatsapp');

-- CreateEnum
CREATE TYPE "status_mensagem" AS ENUM ('pendente', 'enviada', 'falhou');

-- CreateEnum
CREATE TYPE "tipo_token" AS ENUM ('verificacao_email', 'redefinicao_senha', 'convite');

-- CreateTable
CREATE TABLE "empresa" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "cnpj" VARCHAR(14) NOT NULL,
    "razao_social" TEXT NOT NULL,
    "nome_fantasia" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "whatsapp" VARCHAR(13) NOT NULL,
    "endereco" TEXT NOT NULL,
    "cep" VARCHAR(8) NOT NULL,
    "status" "status_empresa" NOT NULL DEFAULT 'pendente',
    "gateway_conta_id" TEXT,
    "aprovada_em" TIMESTAMPTZ(3),
    "status_alterado_por" UUID,
    "status_alterado_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "empresa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuario" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nome" TEXT NOT NULL,
    "cpf" VARCHAR(11),
    "data_nascimento" DATE,
    "email" TEXT NOT NULL,
    "telefone" VARCHAR(13),
    "senha_hash" TEXT NOT NULL,
    "tipo" "tipo_usuario" NOT NULL,
    "whatsapp_optin" BOOLEAN NOT NULL DEFAULT false,
    "whatsapp_optin_em" TIMESTAMPTZ(3),
    "termos_versao" TEXT,
    "termos_aceitos_em" TIMESTAMPTZ(3),
    "preferencias" JSONB NOT NULL DEFAULT '{}',
    "email_verificado_em" TIMESTAMPTZ(3),
    "tentativas_login" INTEGER NOT NULL DEFAULT 0,
    "bloqueado_ate" TIMESTAMPTZ(3),
    "excluido_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membro_empresa" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "empresa_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "perfil" "perfil_membro" NOT NULL,
    "espacos_permitidos" UUID[] DEFAULT ARRAY[]::UUID[],
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "membro_empresa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plano" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nome" TEXT NOT NULL,
    "preco_mensal_centavos" INTEGER NOT NULL,
    "limite_espacos" INTEGER,
    "limite_membros" INTEGER,
    "comissao_percentual" DECIMAL(5,2) NOT NULL,
    "recursos" JSONB NOT NULL DEFAULT '{}',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plano_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assinatura_empresa" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "empresa_id" UUID NOT NULL,
    "plano_id" UUID NOT NULL,
    "status" "status_assinatura" NOT NULL DEFAULT 'em_teste',
    "teste_ate" TIMESTAMPTZ(3),
    "proximo_vencimento" TIMESTAMPTZ(3),
    "gateway_assinatura_id" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assinatura_empresa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categoria" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nome" TEXT NOT NULL,
    "icone" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "categoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "espaco" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "empresa_id" UUID NOT NULL,
    "categoria_id" UUID NOT NULL,
    "politica_id" UUID,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "capacidade" INTEGER NOT NULL,
    "endereco" TEXT NOT NULL,
    "regiao" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "comodidades" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "regras" TEXT,
    "exige_aprovacao" BOOLEAN NOT NULL DEFAULT false,
    "duracao_minima" INTEGER NOT NULL DEFAULT 60,
    "intervalo_preparo" INTEGER NOT NULL DEFAULT 0,
    "antecedencia_min" INTEGER NOT NULL DEFAULT 0,
    "antecedencia_max" INTEGER NOT NULL DEFAULT 180,
    "sinal_percentual" INTEGER NOT NULL DEFAULT 100,
    "taxa_limpeza_centavos" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "espaco_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "espaco_foto" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "espaco_id" UUID NOT NULL,
    "caminho" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "espaco_foto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "horario_funcionamento" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "espaco_id" UUID NOT NULL,
    "dia_semana" SMALLINT NOT NULL,
    "abre" TIME(0) NOT NULL,
    "fecha" TIME(0) NOT NULL,

    CONSTRAINT "horario_funcionamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tarifa" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "espaco_id" UUID NOT NULL,
    "modalidade" "modalidade_tarifa" NOT NULL,
    "dia_semana" SMALLINT NOT NULL,
    "inicio" TIME(0),
    "fim" TIME(0),
    "valor_centavos" INTEGER NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tarifa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bloqueio" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "espaco_id" UUID NOT NULL,
    "inicio" TIMESTAMPTZ(3) NOT NULL,
    "fim" TIMESTAMPTZ(3) NOT NULL,
    "motivo" TEXT,
    "criado_por" UUID,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bloqueio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "politica_cancelamento" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "empresa_id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "faixas" JSONB NOT NULL,
    "sinal_reembolsavel" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "politica_cancelamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reserva" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "codigo" VARCHAR(10) NOT NULL,
    "espaco_id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "recorrencia_id" UUID,
    "periodo" tstzrange NOT NULL,
    "periodo_bloqueio" tstzrange NOT NULL,
    "convidados" INTEGER NOT NULL,
    "status" "status_reserva" NOT NULL DEFAULT 'pre_reserva',
    "valor_total_centavos" INTEGER NOT NULL,
    "valor_sinal_centavos" INTEGER NOT NULL,
    "origem" "origem_reserva" NOT NULL DEFAULT 'vitrine',
    "expira_em" TIMESTAMPTZ(3),
    "checkin_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reserva_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recorrencia" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "espaco_id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "frequencia" "frequencia_recorrencia" NOT NULL,
    "dia_semana" SMALLINT NOT NULL,
    "inicio" TIME(0) NOT NULL,
    "fim" TIME(0) NOT NULL,
    "data_inicio" DATE NOT NULL,
    "data_fim" DATE NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recorrencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pagamento" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "reserva_id" UUID NOT NULL,
    "tipo" "tipo_pagamento" NOT NULL,
    "metodo" "metodo_pagamento" NOT NULL,
    "status" "status_pagamento" NOT NULL DEFAULT 'pendente',
    "valor_centavos" INTEGER NOT NULL,
    "gateway_cobranca_id" TEXT,
    "vencimento" TIMESTAMPTZ(3),
    "pago_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pagamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reembolso" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "pagamento_id" UUID NOT NULL,
    "valor_centavos" INTEGER NOT NULL,
    "percentual" INTEGER NOT NULL,
    "status" "status_reembolso" NOT NULL DEFAULT 'pendente',
    "motivo" TEXT,
    "gateway_estorno_id" TEXT,
    "processado_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reembolso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lancamento" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "empresa_id" UUID NOT NULL,
    "reserva_id" UUID,
    "pagamento_id" UUID,
    "tipo" "tipo_lancamento" NOT NULL,
    "valor_centavos" INTEGER NOT NULL,
    "descricao" TEXT,
    "competencia" DATE NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lancamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "avaliacao" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "reserva_id" UUID NOT NULL,
    "espaco_id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "nota" SMALLINT NOT NULL,
    "comentario" TEXT,
    "resposta" TEXT,
    "respondida_em" TIMESTAMPTZ(3),
    "denunciada" BOOLEAN NOT NULL DEFAULT false,
    "oculta" BOOLEAN NOT NULL DEFAULT false,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "avaliacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notificacao" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "usuario_id" UUID NOT NULL,
    "tipo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "mensagem" TEXT NOT NULL,
    "link" TEXT,
    "lida_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notificacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mensagem_log" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "usuario_id" UUID,
    "canal" "canal_mensagem" NOT NULL,
    "modelo" TEXT NOT NULL,
    "status" "status_mensagem" NOT NULL DEFAULT 'pendente',
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "provedor_id" TEXT,
    "erro" TEXT,
    "enviada_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mensagem_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_evento" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "provedor" TEXT NOT NULL,
    "evento_id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "processado_em" TIMESTAMPTZ(3),
    "erro" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_evento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "token" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tipo" "tipo_token" NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "usuario_id" UUID,
    "empresa_id" UUID,
    "email" TEXT,
    "dados" JSONB,
    "expira_em" TIMESTAMPTZ(3) NOT NULL,
    "usado_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "token_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "empresa_cnpj_key" ON "empresa"("cnpj");

-- CreateIndex
CREATE INDEX "empresa_status_idx" ON "empresa"("status");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_cpf_key" ON "usuario"("cpf");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_email_key" ON "usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "membro_empresa_usuario_id_key" ON "membro_empresa"("usuario_id");

-- CreateIndex
CREATE INDEX "membro_empresa_empresa_id_idx" ON "membro_empresa"("empresa_id");

-- CreateIndex
CREATE UNIQUE INDEX "plano_nome_key" ON "plano"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "assinatura_empresa_empresa_id_key" ON "assinatura_empresa"("empresa_id");

-- CreateIndex
CREATE INDEX "assinatura_empresa_plano_id_idx" ON "assinatura_empresa"("plano_id");

-- CreateIndex
CREATE INDEX "assinatura_empresa_status_idx" ON "assinatura_empresa"("status");

-- CreateIndex
CREATE UNIQUE INDEX "categoria_nome_key" ON "categoria"("nome");

-- CreateIndex
CREATE INDEX "espaco_categoria_id_idx" ON "espaco"("categoria_id");

-- CreateIndex
CREATE INDEX "espaco_politica_id_idx" ON "espaco"("politica_id");

-- CreateIndex
CREATE INDEX "espaco_regiao_idx" ON "espaco"("regiao");

-- CreateIndex
CREATE INDEX "espaco_ativo_capacidade_idx" ON "espaco"("ativo", "capacidade");

-- CreateIndex
CREATE UNIQUE INDEX "espaco_empresa_id_nome_key" ON "espaco"("empresa_id", "nome");

-- CreateIndex
CREATE UNIQUE INDEX "espaco_foto_caminho_key" ON "espaco_foto"("caminho");

-- CreateIndex
CREATE INDEX "espaco_foto_espaco_id_ordem_idx" ON "espaco_foto"("espaco_id", "ordem");

-- CreateIndex
CREATE INDEX "horario_funcionamento_espaco_id_dia_semana_idx" ON "horario_funcionamento"("espaco_id", "dia_semana");

-- CreateIndex
CREATE INDEX "tarifa_espaco_id_dia_semana_idx" ON "tarifa"("espaco_id", "dia_semana");

-- CreateIndex
CREATE INDEX "bloqueio_espaco_id_inicio_fim_idx" ON "bloqueio"("espaco_id", "inicio", "fim");

-- CreateIndex
CREATE INDEX "bloqueio_criado_por_idx" ON "bloqueio"("criado_por");

-- CreateIndex
CREATE UNIQUE INDEX "politica_cancelamento_empresa_id_nome_key" ON "politica_cancelamento"("empresa_id", "nome");

-- CreateIndex
CREATE UNIQUE INDEX "reserva_codigo_key" ON "reserva"("codigo");

-- CreateIndex
CREATE INDEX "reserva_espaco_id_status_idx" ON "reserva"("espaco_id", "status");

-- CreateIndex
CREATE INDEX "reserva_cliente_id_idx" ON "reserva"("cliente_id");

-- CreateIndex
CREATE INDEX "reserva_recorrencia_id_idx" ON "reserva"("recorrencia_id");

-- CreateIndex
CREATE INDEX "reserva_status_expira_em_idx" ON "reserva"("status", "expira_em");

-- CreateIndex
CREATE INDEX "recorrencia_espaco_id_idx" ON "recorrencia"("espaco_id");

-- CreateIndex
CREATE INDEX "recorrencia_cliente_id_idx" ON "recorrencia"("cliente_id");

-- CreateIndex
CREATE UNIQUE INDEX "pagamento_gateway_cobranca_id_key" ON "pagamento"("gateway_cobranca_id");

-- CreateIndex
CREATE INDEX "pagamento_reserva_id_idx" ON "pagamento"("reserva_id");

-- CreateIndex
CREATE INDEX "pagamento_status_idx" ON "pagamento"("status");

-- CreateIndex
CREATE UNIQUE INDEX "reembolso_gateway_estorno_id_key" ON "reembolso"("gateway_estorno_id");

-- CreateIndex
CREATE INDEX "reembolso_pagamento_id_idx" ON "reembolso"("pagamento_id");

-- CreateIndex
CREATE INDEX "lancamento_empresa_id_competencia_idx" ON "lancamento"("empresa_id", "competencia");

-- CreateIndex
CREATE INDEX "lancamento_reserva_id_idx" ON "lancamento"("reserva_id");

-- CreateIndex
CREATE INDEX "lancamento_pagamento_id_idx" ON "lancamento"("pagamento_id");

-- CreateIndex
CREATE UNIQUE INDEX "avaliacao_reserva_id_key" ON "avaliacao"("reserva_id");

-- CreateIndex
CREATE INDEX "avaliacao_espaco_id_idx" ON "avaliacao"("espaco_id");

-- CreateIndex
CREATE INDEX "avaliacao_cliente_id_idx" ON "avaliacao"("cliente_id");

-- CreateIndex
CREATE INDEX "notificacao_usuario_id_lida_em_idx" ON "notificacao"("usuario_id", "lida_em");

-- CreateIndex
CREATE INDEX "mensagem_log_usuario_id_idx" ON "mensagem_log"("usuario_id");

-- CreateIndex
CREATE INDEX "mensagem_log_status_idx" ON "mensagem_log"("status");

-- CreateIndex
CREATE UNIQUE INDEX "webhook_evento_evento_id_key" ON "webhook_evento"("evento_id");

-- CreateIndex
CREATE UNIQUE INDEX "token_token_hash_key" ON "token"("token_hash");

-- CreateIndex
CREATE INDEX "token_usuario_id_tipo_idx" ON "token"("usuario_id", "tipo");

-- CreateIndex
CREATE INDEX "token_empresa_id_tipo_idx" ON "token"("empresa_id", "tipo");

-- AddForeignKey
ALTER TABLE "empresa" ADD CONSTRAINT "empresa_status_alterado_por_fkey" FOREIGN KEY ("status_alterado_por") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membro_empresa" ADD CONSTRAINT "membro_empresa_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membro_empresa" ADD CONSTRAINT "membro_empresa_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assinatura_empresa" ADD CONSTRAINT "assinatura_empresa_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assinatura_empresa" ADD CONSTRAINT "assinatura_empresa_plano_id_fkey" FOREIGN KEY ("plano_id") REFERENCES "plano"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "espaco" ADD CONSTRAINT "espaco_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "espaco" ADD CONSTRAINT "espaco_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "espaco" ADD CONSTRAINT "espaco_politica_id_fkey" FOREIGN KEY ("politica_id") REFERENCES "politica_cancelamento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "espaco_foto" ADD CONSTRAINT "espaco_foto_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espaco"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horario_funcionamento" ADD CONSTRAINT "horario_funcionamento_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espaco"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarifa" ADD CONSTRAINT "tarifa_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espaco"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bloqueio" ADD CONSTRAINT "bloqueio_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espaco"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bloqueio" ADD CONSTRAINT "bloqueio_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "politica_cancelamento" ADD CONSTRAINT "politica_cancelamento_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espaco"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_recorrencia_id_fkey" FOREIGN KEY ("recorrencia_id") REFERENCES "recorrencia"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recorrencia" ADD CONSTRAINT "recorrencia_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espaco"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recorrencia" ADD CONSTRAINT "recorrencia_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagamento" ADD CONSTRAINT "pagamento_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reembolso" ADD CONSTRAINT "reembolso_pagamento_id_fkey" FOREIGN KEY ("pagamento_id") REFERENCES "pagamento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lancamento" ADD CONSTRAINT "lancamento_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lancamento" ADD CONSTRAINT "lancamento_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reserva"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lancamento" ADD CONSTRAINT "lancamento_pagamento_id_fkey" FOREIGN KEY ("pagamento_id") REFERENCES "pagamento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacao" ADD CONSTRAINT "avaliacao_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacao" ADD CONSTRAINT "avaliacao_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espaco"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacao" ADD CONSTRAINT "avaliacao_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacao" ADD CONSTRAINT "notificacao_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensagem_log" ADD CONSTRAINT "mensagem_log_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ============================================================
-- manual: integridade que o schema do Prisma não expressa
-- ============================================================

-- RN01 / RNF03: duas reservas ativas não se sobrepõem no mesmo espaço (já contando o intervalo de preparo)
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_sem_sobreposicao"
  EXCLUDE USING gist ("espaco_id" WITH =, "periodo_bloqueio" WITH &&)
  WHERE ("status" IN ('pre_reserva', 'aguardando_aprovacao', 'confirmada'));

ALTER TABLE "reserva" ADD CONSTRAINT "reserva_periodo_valido"
  CHECK (NOT isempty("periodo") AND "periodo_bloqueio" @> "periodo");
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_valores_validos"
  CHECK ("valor_total_centavos" >= 0 AND "valor_sinal_centavos" BETWEEN 0 AND "valor_total_centavos" AND "convidados" > 0);

ALTER TABLE "espaco" ADD CONSTRAINT "espaco_sinal_percentual" CHECK ("sinal_percentual" BETWEEN 0 AND 100);
ALTER TABLE "espaco" ADD CONSTRAINT "espaco_valores_validos"
  CHECK ("capacidade" > 0 AND "taxa_limpeza_centavos" >= 0 AND "duracao_minima" > 0 AND "intervalo_preparo" >= 0);
ALTER TABLE "horario_funcionamento" ADD CONSTRAINT "horario_valido" CHECK ("dia_semana" BETWEEN 0 AND 6 AND "abre" < "fecha");
ALTER TABLE "tarifa" ADD CONSTRAINT "tarifa_valida" CHECK ("dia_semana" BETWEEN 0 AND 6 AND "valor_centavos" > 0);
ALTER TABLE "bloqueio" ADD CONSTRAINT "bloqueio_valido" CHECK ("inicio" < "fim");
ALTER TABLE "avaliacao" ADD CONSTRAINT "avaliacao_nota" CHECK ("nota" BETWEEN 1 AND 5);
ALTER TABLE "pagamento" ADD CONSTRAINT "pagamento_valor" CHECK ("valor_centavos" > 0);
ALTER TABLE "reembolso" ADD CONSTRAINT "reembolso_valores" CHECK ("valor_centavos" > 0 AND "percentual" BETWEEN 0 AND 100);
ALTER TABLE "plano" ADD CONSTRAINT "plano_valores"
  CHECK ("preco_mensal_centavos" >= 0 AND "comissao_percentual" BETWEEN 0 AND 100);

-- ============================================================
-- manual: a Data API do Supabase (PostgREST) expõe o schema public.
-- RLS ligado sem nenhuma policy + REVOKE = nada acessível por anon/authenticated.
-- A API do WeLoc conecta como dono das tabelas, que não é afetado pelo RLS.
-- ============================================================
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;
  END IF;
END $$;
