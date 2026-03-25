/**
 * Corrige mensagens já salvas com assinatura no formato:
 *   *<nick> diz:*\n\n<texto>
 *
 * A assinatura foi injeta no frontend usando o nick do usuário logado.
 * Você pediu para esse `<nick>` aparecer como o nome REAL do contato
 * (conversation -> contact).
 *
 * Uso:
 *   cd backend
 *   node ./scripts/fix-signature-nick.cjs
 */

const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

function loadDotEnv() {
  const p = path.join(__dirname, '..', '.env');
  try {
    const raw = fs.readFileSync(p, 'utf8');
    for (const line of raw.split('\n')) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const eq = t.indexOf('=');
      if (eq === -1) continue;
      const key = t.slice(0, eq).trim();
      let val = t.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = val;
    }
  } catch {
    /* sem .env */
  }
}

loadDotEnv();

async function main() {
  const client = new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
  });

  await client.connect();

  const signatureRegex = '^\\*[^*\\r\\n]+ diz:\\*';

  const before = await client.query(
    'select count(*) as n from "message" m where m."fromMe"=true and m."body" ~ $1',
    [signatureRegex],
  );

  const update = await client.query(
    `
      UPDATE "message" m
      SET "body" = regexp_replace(
        m."body",
        '^\\*[^*\\r\\n]+ diz:\\*\\s*',
        '*' || c."name" || ' diz:*\\n\\n'
      )
      FROM "conversation" conv
      JOIN "contact" c ON c.id = conv."contactId"
      WHERE m."conversationId" = conv.id
        AND m."fromMe" = true
        AND m."body" ~ $1
        AND c."name" IS NOT NULL
        AND c."name" <> ''
    `,
    [signatureRegex],
  );

  // show 3 samples
  const sample = await client.query(
    `
      SELECT
        m."id",
        m."fromMe",
        left(m."body", 60) as body_start,
        c."name" as contact_name
      FROM "message" m
      JOIN "conversation" conv ON conv.id = m."conversationId"
      JOIN "contact" c ON c.id = conv."contactId"
      WHERE m."fromMe"=true
        AND m."body" ~ $1
      ORDER BY m."id" DESC
      LIMIT 3
    `,
    [signatureRegex],
  );

  console.log('Messages with signature before:', before.rows[0].n);
  console.log('Rows updated:', update.rowCount);
  console.log('Sample:', sample.rows);

  await client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

