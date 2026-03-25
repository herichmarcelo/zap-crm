import 'reflect-metadata';
import { DataSource } from 'typeorm';

import { Contact } from '../src/entities/contact.entity';
import { Conversation } from '../src/entities/conversation.entity';
import { Message } from '../src/entities/message.entity';
import { Team } from '../src/entities/team.entity';
import { User } from '../src/entities/user.entity';
import { WhatsAppInstance } from '../src/entities/whatsapp-instance.entity';

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

function num(name: string, def: string): number {
  const v = process.env[name] ?? def;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`Invalid number env: ${name}=${v}`);
  return n;
}

async function setPgSequence(ds: DataSource, table: string, pk: string) {
  // Ensure SERIAL sequences continue after explicit id inserts.
  await ds.query(
    `SELECT setval(pg_get_serial_sequence($1,$2), COALESCE((SELECT MAX(${pk}) FROM "${table}"), 1), true)`,
    [table, pk],
  );
}

async function main() {
  const sqlitePath = process.env.SQLITE_PATH ?? 'database.sqlite';

  const pg = {
    host: required('DB_HOST'),
    port: num('DB_PORT', '5432'),
    username: required('DB_USERNAME'),
    password: required('DB_PASSWORD'),
    database: required('DB_DATABASE'),
  };

  const entities = [Contact, Conversation, Message, User, Team, WhatsAppInstance];

  const sqliteDS = new DataSource({
    type: 'sqlite',
    database: sqlitePath,
    entities,
    synchronize: false,
  });

  const pgDS = new DataSource({
    type: 'postgres',
    host: pg.host,
    port: pg.port,
    username: pg.username,
    password: pg.password,
    database: pg.database,
    entities,
    // Create tables if they don't exist yet (dev migration).
    synchronize: true,
  });

  await sqliteDS.initialize();
  await pgDS.initialize();

  try {
    // Read from SQLite
    const teams = await sqliteDS.getRepository(Team).find();
    const userRows = (await sqliteDS.query(`SELECT * FROM user`)) as Record<string, unknown>[];

    const contacts = await sqliteDS.getRepository(Contact).find();
    const instances = await sqliteDS.getRepository(WhatsAppInstance).find({ relations: ['team'] });
    const conversations = await sqliteDS.getRepository(Conversation).find({
      relations: ['contact', 'agent', 'team'],
    });
    const messages = await sqliteDS.getRepository(Message).find({
      relations: ['conversation'],
    });

    // Write to Postgres (id-preserving)
    // Teams
    await pgDS.getRepository(Team).save(
      teams.map((t) => ({ id: t.id, name: t.name, isDefault: t.isDefault })),
    );

    // Users (mantém hash bcrypt: coluna legada `password` ou `password_hash`)
    await pgDS.getRepository(User).save(
      userRows.map((row) => {
        const pwd = row.password_hash ?? row.password ?? row.passwordHash;
        const teamId = row.teamId as number | null | undefined;
        return {
          id: row.id as number,
          email: row.email as string,
          passwordHash: String(pwd ?? ''),
          name: row.name as string,
          role: row.role as 'admin' | 'agent',
          phone: (row.phone as string | null) ?? null,
          attendanceNickname: (row.attendanceNickname as string | null) ?? null,
          signatureEnabled: Boolean(row.signatureEnabled),
          publicProfileId: (row.publicProfileId as string | null) ?? null,
          photoUrl: (row.photo_url as string | null) ?? (row.photoUrl as string | null) ?? null,
          team: teamId ? { id: teamId } : undefined,
          createdAt: row.createdAt as Date,
        };
      }),
    );

    // Contacts
    await pgDS.getRepository(Contact).save(
      contacts.map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        pushName: c.pushName,
        profilePicUrl: c.profilePicUrl,
        lastAvatarUpdate: (c as { lastAvatarUpdate?: Date | null }).lastAvatarUpdate ?? null,
        createdAt: c.createdAt,
      })),
    );

    // WhatsApp instances
    await pgDS.getRepository(WhatsAppInstance).save(
      instances.map((i) => ({
        id: i.id,
        instanceId: i.instanceId,
        name: i.name,
        ownerJid: i.ownerJid,
        status: i.status,
        team: i.team ? { id: i.team.id } : undefined,
        createdAt: i.createdAt,
        updatedAt: i.updatedAt,
      })),
    );

    // Conversations
    await pgDS.getRepository(Conversation).save(
      conversations.map((c) => ({
        id: c.id,
        status: c.status,
        kanbanStatus: c.kanbanStatus,
        instanceId: c.instanceId,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        contact: { id: c.contact.id },
        agent: c.agent ? ({ id: c.agent.id } as any) : null,
        team: c.team ? ({ id: c.team.id } as any) : null,
      })),
    );

    // Messages
    await pgDS.getRepository(Message).save(
      messages.map((m) => ({
        id: m.id,
        body: m.body,
        fromMe: m.fromMe,
        type: m.type,
        aiIntent: m.aiIntent,
        aiSuggestion: m.aiSuggestion,
        aiPriority: m.aiPriority,
        timestamp: m.timestamp,
        conversation: { id: (m.conversation as any).id },
      })),
    );

    // Fix sequences
    await setPgSequence(pgDS, 'team', 'id');
    await setPgSequence(pgDS, 'user', 'id');
    await setPgSequence(pgDS, 'contact', 'id');
    await setPgSequence(pgDS, 'whats_app_instance', 'id');
    await setPgSequence(pgDS, 'conversation', 'id');
    await setPgSequence(pgDS, 'message', 'id');

    console.log('Migration completed successfully.');
    console.log(`- Teams: ${teams.length}`);
    console.log(`- Users: ${userRows.length}`);
    console.log(`- Contacts: ${contacts.length}`);
    console.log(`- Instances: ${instances.length}`);
    console.log(`- Conversations: ${conversations.length}`);
    console.log(`- Messages: ${messages.length}`);
  } finally {
    await sqliteDS.destroy();
    await pgDS.destroy();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

