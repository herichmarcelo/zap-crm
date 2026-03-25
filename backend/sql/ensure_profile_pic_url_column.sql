-- Postgres: tabela **contact** (singular). Coluna alinhada ao NeoZap (foto real WhatsApp, texto apenas).
-- Se você já tinha "profilePicUrl" de uma versão antiga do TypeORM, renomeie uma vez:

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'contact' AND column_name = 'profilePicUrl'
  ) THEN
    ALTER TABLE "contact" RENAME COLUMN "profilePicUrl" TO profile_pic_url;
  END IF;
END $$;

-- Instalação nova (sem sync): TEXT = URL completa da Meta (sem corte no meio do token)
ALTER TABLE "contact" ADD COLUMN IF NOT EXISTS profile_pic_url TEXT NULL;
