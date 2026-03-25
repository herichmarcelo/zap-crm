-- Shopee Open Platform — lojas e pedidos (Postgres).
-- Com TYPEORM_SYNCHRONIZE=true o TypeORM cria/atualiza automaticamente.

CREATE TABLE IF NOT EXISTS shopee_stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id BIGINT NOT NULL UNIQUE,
  partner_id INT NOT NULL,
  access_token TEXT NULL,
  refresh_token TEXT NULL,
  token_expires_at TIMESTAMPTZ NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shopee_stores_status ON shopee_stores(status);

CREATE TABLE IF NOT EXISTS shopee_orders (
  order_sn VARCHAR(128) PRIMARY KEY,
  total_amount DECIMAL(18,2) NOT NULL,
  order_status VARCHAR(64) NOT NULL,
  customer_name VARCHAR(500) NULL,
  shipping_carrier VARCHAR(200) NULL,
  panel_item_id INT NULL REFERENCES panel_item(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shopee_orders_panel_item ON shopee_orders(panel_item_id);
