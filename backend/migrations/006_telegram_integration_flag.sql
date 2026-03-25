-- Ativa/desativa globalmente a integração Telegram no CRM (singleton crm_settings).

ALTER TABLE crm_settings
  ADD COLUMN IF NOT EXISTS telegram_integration_enabled BOOLEAN NOT NULL DEFAULT false;
