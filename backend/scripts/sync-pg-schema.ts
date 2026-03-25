/**
 * Cria/atualiza tabelas no Postgres conforme as entidades (equivalente ao synchronize do Nest).
 * Uso: na pasta backend, com .env → npm run db:sync-schema
 */
import 'reflect-metadata';
import 'dotenv/config';
import path from 'path';
import { DataSource } from 'typeorm';

async function main() {
  const host = process.env.DB_HOST;
  const port = Number(process.env.DB_PORT ?? '5432');
  const username = process.env.DB_USERNAME;
  const password = process.env.DB_PASSWORD;
  const database = process.env.DB_DATABASE;
  if (!host || !username || password === undefined || !database) {
    throw new Error('Defina DB_HOST, DB_USERNAME, DB_PASSWORD e DB_DATABASE no .env');
  }

  const entitiesGlob = path.join(__dirname, '../src/entities/*.{ts,js}');

  const ds = new DataSource({
    type: 'postgres',
    host,
    port,
    username,
    password,
    database,
    entities: [entitiesGlob],
    synchronize: true,
    logging: ['error', 'warn', 'schema'],
  });

  await ds.initialize();
  console.log(`OK — schema sincronizado em ${host}:${port}/${database}`);
  await ds.destroy();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
