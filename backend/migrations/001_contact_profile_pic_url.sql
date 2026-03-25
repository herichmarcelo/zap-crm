-- Referência para PostgreSQL (ajuste o nome da tabela se usar schema).
-- O TypeORM neste projeto usa por padrão coluna camelCase "profilePicUrl" com synchronize;
-- em bancos criados manualmente, você pode alinhar ao snake_case:

-- ALTER TABLE contacts ADD COLUMN IF NOT EXISTS profile_pic_url VARCHAR(512) NULL;
-- ou manter profilePicUrl conforme entidade atual.

-- SQLite: coluna já criada via synchronize / tipo TEXT implícito.
