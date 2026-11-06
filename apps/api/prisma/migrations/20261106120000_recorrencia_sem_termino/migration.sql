-- RF14: a data de término da recorrência é opcional
ALTER TABLE "recorrencia" ALTER COLUMN "data_fim" DROP NOT NULL;
