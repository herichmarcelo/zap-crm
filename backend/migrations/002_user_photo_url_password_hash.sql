-- Migração PostgreSQL: foto de perfil + nomenclatura explícita do hash de senha.
-- Execute manualmente em produção quando TYPEORM_SYNCHRONIZE estiver desligado.
--
-- A coluna legada "password" armazenava bcrypt; renomeamos para "password_hash".
-- Em instalações novas, o TypeORM já cria "password_hash" e "photo_url".

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS photo_url VARCHAR(255) NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'user' AND column_name = 'password'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'user' AND column_name = 'password_hash'
  ) THEN
    ALTER TABLE "user" RENAME COLUMN password TO password_hash;
  END IF;
END $$;

-- SQLite (referência manual, SQLite 3.25+):
-- ALTER TABLE user ADD COLUMN photo_url VARCHAR(255) NULL;
-- ALTER TABLE user RENAME COLUMN password TO password_hash;
