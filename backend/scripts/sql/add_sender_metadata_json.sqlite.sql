-- SQLite 3.35+: IF NOT EXISTS na coluna. Versões antigas: rode só o ALTER (falha se já existir).
-- Preferível: npm run db:ensure-sender-metadata (detecta se a coluna já existe)
ALTER TABLE message ADD COLUMN senderMetadataJson text;
