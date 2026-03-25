/**
 * Debug: lista mensagens do Postgres que parecem ser reações.
 * Uso (com .env do backend): na pasta `backend`:
 *   node --require ts-node/register ./scripts/debug-reactions.ts
 */
import 'dotenv/config';
import { DataSource } from 'typeorm';

function getEnv(name: string, def?: string) {
  const v = process.env[name] ?? def;
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

async function main() {
  const dbType = (process.env.DB_TYPE ?? 'postgres').toLowerCase();
  if (dbType !== 'postgres') {
    console.log('Este debug script foi feito para Postgres.');
    return;
  }

  const ds = new DataSource({
    type: 'postgres',
    host: getEnv('DB_HOST'),
    port: Number(getEnv('DB_PORT', '5432')),
    username: getEnv('DB_USERNAME'),
    password: getEnv('DB_PASSWORD'),
    database: getEnv('DB_DATABASE'),
    entities: [],
  });

  await ds.initialize();

  const rowsEncoded = (await ds.query(
    `SELECT id, "conversationId", "fromMe", "externalId", body, "timestamp"
     FROM "message"
     WHERE body LIKE '%_reaction_:%'
        OR body LIKE '%__reaction__:%'
        OR body LIKE '%reaction:%'
     ORDER BY "timestamp" DESC
     LIMIT 30;`,
  )) as any[];

  console.log('\n=== Encoded reaction messages (_reaction_/reaction:) (last 30) ===');
  for (const r of rowsEncoded) {
    console.log({
      id: r.id,
      conversationId: r.conversationId,
      fromMe: r.fromMe,
      externalId: r.externalId,
      body: r.body,
      timestamp: r.timestamp,
    });
  }

  const rowsEmojiLike = (await ds.query(
    `SELECT id, "conversationId", "fromMe", "externalId", body, "timestamp"
     FROM "message"
     WHERE body IS NOT NULL
       AND body <> ''
       AND length(body) <= 12
       AND body !~ '[0-9A-Za-z]'
     ORDER BY "timestamp" DESC
     LIMIT 30;`,
  )) as any[];

  console.log('\n=== Emoji-like messages (no letters/digits, length <= 12) (last 30) ===');
  for (const r of rowsEmojiLike) {
    console.log({
      id: r.id,
      conversationId: r.conversationId,
      fromMe: r.fromMe,
      externalId: r.externalId,
      body: r.body,
      timestamp: r.timestamp,
    });
  }

  await ds.destroy();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

