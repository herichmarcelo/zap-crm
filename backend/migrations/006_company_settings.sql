-- Preferências gerais (regionalização / tema) — Postgres.
CREATE TABLE IF NOT EXISTS company_settings (
  id SERIAL PRIMARY KEY,
  time_format VARCHAR(8) NOT NULL DEFAULT '24h',
  timezone VARCHAR(64) NOT NULL DEFAULT 'America/Sao_Paulo',
  theme VARCHAR(16) NOT NULL DEFAULT 'system',
  language VARCHAR(16) NOT NULL DEFAULT 'pt-BR',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO company_settings (time_format, timezone, theme, language)
SELECT '24h', 'America/Sao_Paulo', 'system', 'pt-BR'
WHERE NOT EXISTS (SELECT 1 FROM company_settings LIMIT 1);
