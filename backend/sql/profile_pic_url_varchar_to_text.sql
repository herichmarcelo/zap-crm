-- Postgres: se `profile_pic_url` ainda for VARCHAR (ex.: 2048), promove para TEXT.
-- Rode após upgrades antigos para não truncar links pps.whatsapp.net.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'contact' AND column_name = 'profile_pic_url'
      AND data_type <> 'text'
  ) THEN
    ALTER TABLE "contact" ALTER COLUMN "profile_pic_url" TYPE TEXT USING "profile_pic_url"::text;
  END IF;
END $$;
