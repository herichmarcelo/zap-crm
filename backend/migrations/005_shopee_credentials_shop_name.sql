-- Credenciais Shopee no CRM + nome da loja (Postgres).
-- Com TYPEORM_SYNCHRONIZE=true o TypeORM também aplica.

ALTER TABLE crm_settings
  ADD COLUMN IF NOT EXISTS shopee_partner_id INT NULL,
  ADD COLUMN IF NOT EXISTS shopee_partner_key TEXT NULL;

ALTER TABLE shopee_stores
  ADD COLUMN IF NOT EXISTS shop_name VARCHAR(500) NULL;
