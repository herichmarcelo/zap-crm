-- Idempotente: adiciona senderMetadataJson em message (Postgres).
-- Equivalente a: npm run db:ensure-sender-metadata
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'message'
      AND column_name = 'senderMetadataJson'
  ) THEN
    ALTER TABLE message ADD COLUMN "senderMetadataJson" text;
  END IF;
END $$;
