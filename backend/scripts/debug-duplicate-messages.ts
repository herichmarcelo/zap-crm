/**
 * Debug: verifica se existem mensagens duplicadas (externalId nulo vs não-nulo)
 * que podem quebrar o mapeamento de reações no front.
 *
 * Uso:
 *   DB_TYPE=postgres npm run db:debug-dup-messages
 * (ou execute direto node --require ts-node/register ./scripts/debug-duplicate-messages.ts)
 */
import 'dotenv/config';
import { DataSource } from 'typeorm';

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

async function main() {
  const dbType = (process.env.DB_TYPE ?? 'postgres').toLowerCase();
  if (dbType !== 'postgres') {
    console.log('Este script é para Postgres.');
    return;
  }

  const ds = new DataSource({
    type: 'postgres',
    host: required('DB_HOST'),
    port: Number(process.env.DB_PORT ?? '5432'),
    username: required('DB_USERNAME'),
    password: required('DB_PASSWORD'),
    database: required('DB_DATABASE'),
    entities: [],
  });

  await ds.initialize();

  const conversationId = process.env.DEBUG_CONVERSATION_ID ?? '6';

  const rows = (await ds.query(
    `WITH null_msgs AS (
      SELECT id, body, "timestamp" AS ts, "fromMe"
      FROM "message"
      WHERE "conversationId" = $1
        AND "externalId" IS NULL
        AND body IS NOT NULL
        AND body <> ''
    )
    SELECT
      n.id AS null_id,
      n.body,
      n."fromMe",
      n.ts AS null_ts,
      m.id AS matched_id,
      m."externalId" AS matched_externalId,
      m."timestamp" AS matched_ts,
      ABS(EXTRACT(EPOCH FROM (m."timestamp" - n.ts)))::int AS diff_seconds
    FROM null_msgs n
    JOIN "message" m
      ON m."conversationId" = $1
     AND m.body = n.body
     AND m."fromMe" = n."fromMe"
     AND m."externalId" IS NOT NULL
    WHERE ABS(EXTRACT(EPOCH FROM (m."timestamp" - n.ts))) <= 300
    ORDER BY diff_seconds ASC
    LIMIT 30;`,
    [conversationId],
  )) as any[];

  console.log(`\n=== Duplas (externalId NULL vs não-NULL) na conversa ${conversationId} (até 5min) ===`);
  if (!rows.length) {
    console.log('Nenhuma duplicata encontrada nesse critério.');
  } else {
    for (const r of rows) {
      console.log(r);
    }
  }

  await ds.destroy();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

