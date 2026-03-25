-- Horário de atendimento + mensagem fora do expediente (Postgres).
-- Com TYPEORM_SYNCHRONIZE=true o TypeORM também cria/atualiza.

ALTER TABLE crm_settings
  ADD COLUMN IF NOT EXISTS offline_auto_reply_enabled BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE crm_settings
  ADD COLUMN IF NOT EXISTS offline_message TEXT NULL;

CREATE TABLE IF NOT EXISTS business_hours (
  id SERIAL PRIMARY KEY,
  day_of_week INT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  start_time VARCHAR(12) NOT NULL,
  lunch_start VARCHAR(12) NOT NULL,
  lunch_end VARCHAR(12) NOT NULL,
  end_time VARCHAR(12) NOT NULL,
  timezone VARCHAR(80) NOT NULL DEFAULT 'America/Sao_Paulo',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_business_hours_day ON business_hours(day_of_week);
