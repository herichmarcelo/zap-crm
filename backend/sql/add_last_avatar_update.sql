-- Postgres: tabela **contact** (singular). Carimbo para o worker diário de fotos (só URL em profile_pic_url).

ALTER TABLE "contact" ADD COLUMN IF NOT EXISTS "last_avatar_update" TIMESTAMP NULL;
