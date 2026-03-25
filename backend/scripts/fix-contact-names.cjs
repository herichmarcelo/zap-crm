/**
 * Alinha `contact.name` com `contact.pushName` quando `name` ficou “poluído”
 * por payload inicial de `fromMe=true`.
 *
 * Uso:
 *   cd backend
 *   node ./scripts/fix-contact-names.cjs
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

  const updateRes = await client.query(
    'UPDATE "contact" SET "name"="pushName" ' +
      'WHERE "pushName" IS NOT NULL AND "name" <> "pushName"'
  );

  const sampleRes = await client.query(
    'SELECT id, phone, "name", "pushName", "profilePicUrl" FROM "contact" ' +
      'WHERE "profilePicUrl" IS NULL ' +
      'ORDER BY id DESC ' +
      'LIMIT 5'
  );

  console.log('Updated rows:', updateRes.rowCount);
  console.log('Sample (last 5) =>', sampleRes.rows);
  await client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

