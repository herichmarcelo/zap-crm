/**
 * Cria ou atualiza um usuário administrador (senha com bcrypt, role admin).
 * Só altera colunas que existem na tabela (compatível com bancos antigos).
 *
 * Uso (na pasta backend, com .env carregado):
 *   npm run db:seed-admin
 *
 * Variáveis opcionais:
 *   SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, SEED_ADMIN_NAME,
 *   SEED_ADMIN_PHONE, SEED_ADMIN_NICKNAME
 */
import 'dotenv/config';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';

const DEFAULT_EMAIL = 'herich.marcelo@neozap.com';
const DEFAULT_PASSWORD = '102030';
const DEFAULT_NAME = 'Herich Marcelo';
const DEFAULT_PHONE = '+5545988206525';
const DEFAULT_NICKNAME = 'Herich';

function buildDataSource(): DataSource {
  const dbType = (process.env.DB_TYPE ?? 'sqlite').toLowerCase();
  if (dbType === 'postgres') {
    const host = process.env.DB_HOST;
    const port = Number(process.env.DB_PORT ?? '5432');
    const username = process.env.DB_USERNAME;
    const password = process.env.DB_PASSWORD;
    const database = process.env.DB_DATABASE;
    if (!host) throw new Error('Missing env: DB_HOST');
    if (!username) throw new Error('Missing env: DB_USERNAME');
    if (password === undefined) throw new Error('Missing env: DB_PASSWORD');
    if (!database) throw new Error('Missing env: DB_DATABASE');
    return new DataSource({
      type: 'postgres',
      host,
      port,
      username,
      password,
      database,
      entities: [],
    });
  }
  const sqlitePath = process.env.SQLITE_PATH ?? 'database.sqlite';
  return new DataSource({
    type: 'sqlite',
    database: sqlitePath,
    entities: [],
  });
}

/** Resolve nome real da coluna na tabela (camelCase ou tudo minúsculo). */
function resolveColumn(colSet: Set<string>, logical: string): string | null {
  if (colSet.has(logical)) return logical;
  const lower = logical.toLowerCase();
  for (const c of colSet) {
    if (c.toLowerCase() === lower) return c;
  }
  return null;
}

async function loadColumnSet(ds: DataSource, isPg: boolean): Promise<Set<string>> {
  if (isPg) {
    const rows = (await ds.query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'user'`,
    )) as { column_name: string }[];
    return new Set(rows.map((r) => r.column_name));
  }
  const rows = (await ds.query(`PRAGMA table_info(user)`)) as { name: string }[];
  return new Set(rows.map((r) => r.name));
}

async function main() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? DEFAULT_EMAIL).trim().toLowerCase();
  const plainPassword = process.env.SEED_ADMIN_PASSWORD ?? DEFAULT_PASSWORD;
  const name = (process.env.SEED_ADMIN_NAME ?? DEFAULT_NAME).trim();
  const phone = (process.env.SEED_ADMIN_PHONE ?? DEFAULT_PHONE).trim() || null;
  const attendanceNickname =
    (process.env.SEED_ADMIN_NICKNAME ?? DEFAULT_NICKNAME).trim() || null;

  if (plainPassword.length < 4) {
    throw new Error('Senha deve ter pelo menos 4 caracteres.');
  }

  const ds = buildDataSource();
  await ds.initialize();

  const dbType = (process.env.DB_TYPE ?? 'sqlite').toLowerCase();
  const isPg = dbType === 'postgres';
  const userTable = isPg ? '"user"' : 'user';

  try {
    const hashedPassword = await bcrypt.hash(plainPassword, 10);
    const publicProfileId = randomUUID();
    const colSet = await loadColumnSet(ds, isPg);

    if (colSet.size === 0) {
      throw new Error(
        'Tabela "user" não encontrada. Rode o backend com TYPEORM_SYNCHRONIZE=true ou crie o schema.',
      );
    }

    const quotePg = (col: string) => (/^[a-z_][a-z0-9_]*$/i.test(col) ? col : `"${col}"`);

    const existing = isPg
      ? await ds.query(`SELECT id FROM ${userTable} WHERE email = $1`, [email])
      : await ds.query(`SELECT id FROM ${userTable} WHERE email = ?`, [email]);

    if (existing?.length) {
      const assignments: string[] = [];
      const params: unknown[] = [];
      let n = 1;
      const add = (logical: string, val: unknown) => {
        const col = resolveColumn(colSet, logical);
        if (!col) return;
        const lhs = isPg ? quotePg(col) : col;
        assignments.push(
          isPg ? `${lhs} = $${n++}` : `${lhs} = ?`,
        );
        params.push(val);
      };
      const passCol =
        resolveColumn(colSet, 'password_hash') ||
        resolveColumn(colSet, 'passwordHash') ||
        resolveColumn(colSet, 'password');
      if (passCol) {
        const lhs = isPg ? quotePg(passCol) : passCol;
        assignments.push(isPg ? `${lhs} = $${n++}` : `${lhs} = ?`);
        params.push(hashedPassword);
      }
      add('role', 'admin');
      add('name', name);
      add('phone', phone);
      add('attendanceNickname', attendanceNickname);
      const ppCol = resolveColumn(colSet, 'publicProfileId');
      if (ppCol && isPg) {
        assignments.push(
          `${quotePg(ppCol)} = COALESCE(${quotePg(ppCol)}, $${n++})`,
        );
        params.push(publicProfileId);
      } else if (ppCol && !isPg) {
        assignments.push(`${ppCol} = COALESCE(${ppCol}, ?)`);
        params.push(publicProfileId);
      }
      params.push(email);
      const whereParam = isPg ? `$${n}` : '?';
      await ds.query(
        `UPDATE ${userTable} SET ${assignments.join(', ')} WHERE email = ${whereParam}`,
        params,
      );
      console.log(`OK — usuário atualizado: ${email} (admin, senha: definida no script).`);
      return;
    }

    // INSERT
    const cols: string[] = [];
    const placeholders: string[] = [];
    const insParams: unknown[] = [];
    let n = 1;

    const push = (logical: string, val: unknown) => {
      const col = resolveColumn(colSet, logical);
      if (!col) return;
      cols.push(isPg ? quotePg(col) : col);
      placeholders.push(isPg ? `$${n++}` : '?');
      insParams.push(val);
    };

    const pushRaw = (logical: string, pgRaw: string, sqliteRaw: string) => {
      const col = resolveColumn(colSet, logical);
      if (!col) return;
      cols.push(isPg ? quotePg(col) : col);
      placeholders.push(isPg ? pgRaw : sqliteRaw);
    };

    push('email', email);
    const passColIns =
      resolveColumn(colSet, 'password_hash') ||
      resolveColumn(colSet, 'passwordHash') ||
      resolveColumn(colSet, 'password');
    if (passColIns) {
      cols.push(isPg ? quotePg(passColIns) : passColIns);
      placeholders.push(isPg ? `$${n++}` : '?');
      insParams.push(hashedPassword);
    }
    push('name', name);
    if (resolveColumn(colSet, 'phone')) push('phone', phone);
    if (resolveColumn(colSet, 'attendanceNickname'))
      push('attendanceNickname', attendanceNickname);
    if (resolveColumn(colSet, 'signatureEnabled')) {
      push('signatureEnabled', isPg ? false : 0);
    }
    push('role', 'admin');
    if (resolveColumn(colSet, 'publicProfileId'))
      push('publicProfileId', publicProfileId);
    if (resolveColumn(colSet, 'createdAt')) {
      pushRaw('createdAt', 'NOW()', `datetime('now')`);
    }

    await ds.query(
      `INSERT INTO ${userTable} (${cols.join(', ')}) VALUES (${placeholders.join(', ')})`,
      insParams,
    );
    console.log(`OK — usuário criado: ${email} (admin).`);
  } finally {
    await ds.destroy();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
