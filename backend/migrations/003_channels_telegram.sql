-- Canais omnichannel (Telegram + referência WhatsApp).
-- PostgreSQL: execute manualmente se TYPEORM_SYNCHRONIZE=false.

CREATE TABLE IF NOT EXISTS channels (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NULL,
  channel_type VARCHAR(32) NOT NULL DEFAULT 'whatsapp',
  telegram_token VARCHAR(512) NULL,
  bot_username VARCHAR(255) NULL,
  team_id INT NULL,
  whatsapp_instance_id INT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_channels_channel_type ON channels(channel_type);

-- SQLite (referência): nomes de FK podem variar conforme schema TypeORM.
