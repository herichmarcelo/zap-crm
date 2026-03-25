/**
 * Garante a coluna `senderMetadataJson` na tabela `message` quando
 * TYPEORM_SYNCHRONIZE=false (produção) ou o banco ficou defasado das entidades.
 *
 * Uso (na pasta backend, com .env carregado):
 *   npm run db:ensure-sender-metadata
 *
 * Suporta Postgres e SQLite (mesmo DB_TYPE do app).
 */
import 'reflect-metadata';
import 'dotenv/config';
import path from 'path';
import { DataSource } from 'typeorm';

/** Sem `entities`: só executamos SQL bruto (evita validação de metadados ao rodar o patch). */

async function ensurePostgres(ds: DataSource) {
  await ds.query(`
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
  `);
  console.log('Postgres: coluna message."senderMetadataJson" verificada/criada.');
}

async function ensureSqlite(ds: DataSource) {
  const rows: Array<{ cnt: number }> = await ds.query(
    `SELECT COUNT(*) as cnt FROM pragma_table_info('message') WHERE name = 'senderMetadataJson'`,
  );
  const cnt = Number(rows[0]?.cnt ?? 0);
  if (cnt > 0) {
    console.log('SQLite: coluna message.senderMetadataJson já existe.');
    return;
  }
  await ds.query(`ALTER TABLE message ADD COLUMN senderMetadataJson text`);
  console.log('SQLite: coluna message.senderMetadataJson adicionada.');
}

async function main() {
  const dbType = (process.env.DB_TYPE ?? 'sqlite').toLowerCase();

  if (dbType === 'postgres') {
    const host = process.env.DB_HOST;
    const port = Number(process.env.DB_PORT ?? '5432');
    const username = process.env.DB_USERNAME;
    const password = process.env.DB_PASSWORD;
    const database = process.env.DB_DATABASE;
    if (!host || !username || password === undefined || !database) {
      throw new Error('Postgres: defina DB_HOST, DB_USERNAME, DB_PASSWORD e DB_DATABASE no .env');
    }
    const ds = new DataSource({
      type: 'postgres',
      host,
      port,
      username,
      password,
      database,
      entities: [],
      synchronize: false,
    });
    await ds.initialize();
    try {
      await ensurePostgres(ds);
    } finally {
      await ds.destroy();
    }
    return;
  }

  const sqlitePath = process.env.SQLITE_PATH ?? 'database.sqlite';
  const database = path.isAbsolute(sqlitePath)
    ? sqlitePath
    : path.resolve(process.cwd(), sqlitePath);

  const ds = new DataSource({
    type: 'sqlite',
    database,
    entities: [],
    synchronize: false,
  });
  await ds.initialize();
  try {
    await ensureSqlite(ds);
  } finally {
    await ds.destroy();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
