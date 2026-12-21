import { createClient } from '@libsql/client';
import { mkdirSync } from 'node:fs';

export const SEED_USERS = [
  { id: 'alice', name: 'Alice Ahmed', email: 'alice@example.com' },
  { id: 'bob', name: 'Bob Baig', email: 'bob@example.com' },
  { id: 'carol', name: 'Carol Chaudhry', email: 'carol@example.com' },
];

export async function createDb(url = process.env.DATABASE_URL, authToken = process.env.DATABASE_AUTH_TOKEN) {
  if (!url) {
    mkdirSync('data', { recursive: true });
    url = 'file:data/app.db';
  }
  const db = createClient({ url, authToken });
  await db.batch(
    [
      `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE)`,
      `CREATE TABLE IF NOT EXISTS documents (
         id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id),
         title TEXT NOT NULL, content TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
         updated_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS shares (
         document_id TEXT NOT NULL REFERENCES documents(id), user_id TEXT NOT NULL REFERENCES users(id),
         role TEXT NOT NULL CHECK (role IN ('viewer','editor')),
         PRIMARY KEY (document_id, user_id))`,
      ...SEED_USERS.map((u) => ({
        sql: 'INSERT OR IGNORE INTO users (id, name, email) VALUES (?, ?, ?)',
        args: [u.id, u.name, u.email],
      })),
    ],
    'write',
  );
  return db;
}
