/**
 * Apaga TODAS as mensagens, chatbot_session (por conversa), conversation e contact.
 * Mantém users, teams, instâncias WhatsApp e definições de chatbot.
 *
 * PostgreSQL: defina DB_HOST, DB_PORT, DB_USERNAME, DB_PASSWORD, DB_DATABASE (e DB_TYPE=postgres).
 * SQLite: não defina DB_TYPE ou use DB_TYPE=sqlite; opcional SQLITE_PATH (default database.sqlite).
 *
 * Uso:
 *   cd backend
 *   npm run db:clear-wa-data
 *
 * Carrega variáveis de backend/.env se existir (parsing simples).
 */
const fs = require('fs');
const path = require('path');

function loadDotEnv() {
  const p = path.join(__dirname, '..', '.env');
  try {
    const raw = fs.readFileSync(p, 'utf8');
    // Evita regex literal em ambientes/shells que às vezes quebram escape de `\n`.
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

const TABLES_PG = ['message', 'chatbot_session', 'conversation', 'contact'];

async function clearPostgres() {
  const { Client } = require('pg');
  const client = new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
  });
  await client.connect();
  const list = TABLES_PG.map((t) => `"${t}"`).join(', ');
  await client.query(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
  await client.end();
  console.log('PostgreSQL: contatos, conversas, mensagens e sessões de chatbot removidos.');
}

function clearSqlite() {
  const sqlite3 = require('sqlite3');
  const dbPath = process.env.SQLITE_PATH || path.join(__dirname, '..', 'database.sqlite');
  const db = new sqlite3.Database(dbPath);

  const run = (sql) =>
    new Promise((resolve, reject) => {
      db.run(sql, (err) => (err ? reject(err) : resolve()));
    });

  return run('BEGIN')
    .then(() => run('DELETE FROM message'))
    .then(() => run('DELETE FROM chatbot_session'))
    .then(() => run('DELETE FROM conversation'))
    .then(() => run('DELETE FROM contact'))
    .then(() => run('COMMIT'))
    .then(() => run('VACUUM'))
    .then(() => {
      db.close();
      console.log('SQLite: contatos, conversas, mensagens e sessões de chatbot removidos.');
    })
    .catch((err) => {
      db.run('ROLLBACK', () => {});
      db.close();
      throw err;
    });
}

async function main() {
  const dbType = (process.env.DB_TYPE || 'sqlite').toLowerCase();
  if (dbType === 'postgres') {
    if (!process.env.DB_HOST || !process.env.DB_USERNAME || !process.env.DB_DATABASE) {
      throw new Error(
        'PostgreSQL: defina DB_HOST, DB_USERNAME, DB_DATABASE (e DB_PASSWORD) no ambiente ou no .env',
      );
    }
    await clearPostgres();
  } else {
    await clearSqlite();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
