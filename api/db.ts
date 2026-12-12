import { neon, neonConfig } from '@neondatabase/serverless';
import dns from 'node:dns';
import https from 'node:https';

const resolver = new dns.Resolver();
resolver.setServers(['8.8.8.8', '1.1.1.1']);

neonConfig.fetchFunction = async (url: string, init?: RequestInit) => {
  try {
    return await fetch(url, init);
  } catch (err: any) {
    if (err?.cause?.code !== 'ENOTFOUND') throw err;
    const parsed = new URL(url);
    const ips = await new Promise<string[]>((resolve, reject) => {
      resolver.resolve4(parsed.hostname, (e, addresses) => (e ? reject(e) : resolve(addresses)));
    });
    const ip = ips[0];
    return new Promise<Response>((resolve, reject) => {
      const req = https.request(
        {
          host: ip,
          port: 443,
          path: parsed.pathname + parsed.search,
          method: init?.method || 'POST',
          servername: parsed.hostname,
          headers: {
            ...(init?.headers as Record<string, string>),
            Host: parsed.hostname,
          },
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => {
            const body = Buffer.concat(chunks);
            resolve(
              new Response(body, {
                status: res.statusCode || 200,
                headers: res.headers as Record<string, string>,
              })
            );
          });
        }
      );
      req.on('error', reject);
      if (init?.body) req.write(init.body);
      req.end();
    });
  }
};

export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL environment variable is not set');
  }
  return url;
}

export function getDbName(): string {
  try {
    const parsed = new URL(getDatabaseUrl());
    const name = parsed.pathname.replace(/^\//, '');
    return name || 'neondb';
  } catch {
    return 'neondb';
  }
}

export function getSql() {
  return neon(getDatabaseUrl());
}

let schemaReady: Promise<void> | null = null;

export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS tasks (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          notes TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'pending',
          category TEXT NOT NULL DEFAULT 'Personal',
          effort TEXT NOT NULL DEFAULT 'Normal',
          is_one_thing BOOLEAN NOT NULL DEFAULT FALSE,
          is_up_next BOOLEAN NOT NULL DEFAULT FALSE,
          scheduled_date TEXT NOT NULL DEFAULT '',
          completed_at TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          reminder_at TEXT NOT NULL DEFAULT '',
          reminder_sent BOOLEAN NOT NULL DEFAULT FALSE
        )
      `;
      await sql`ALTER TABLE tasks ADD COLUMN IF NOT EXISTS reminder_at TEXT NOT NULL DEFAULT ''`;
      await sql`ALTER TABLE tasks ADD COLUMN IF NOT EXISTS reminder_sent BOOLEAN NOT NULL DEFAULT FALSE`;
      await sql`
        CREATE TABLE IF NOT EXISTS push_subscriptions (
          endpoint TEXT PRIMARY KEY,
          keys_json TEXT NOT NULL,
          created_at TEXT NOT NULL
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS goals (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          why TEXT NOT NULL DEFAULT '',
          lane TEXT NOT NULL DEFAULT 'month',
          target_date TEXT NOT NULL DEFAULT '',
          archived BOOLEAN NOT NULL DEFAULT FALSE,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          reminder_at TEXT NOT NULL DEFAULT '',
          reminder_sent BOOLEAN NOT NULL DEFAULT FALSE
        )
      `;
      await sql`ALTER TABLE tasks ADD COLUMN IF NOT EXISTS reminder_at TEXT NOT NULL DEFAULT ''`;
      await sql`ALTER TABLE tasks ADD COLUMN IF NOT EXISTS reminder_sent BOOLEAN NOT NULL DEFAULT FALSE`;
      await sql`
        CREATE TABLE IF NOT EXISTS push_subscriptions (
          endpoint TEXT PRIMARY KEY,
          keys_json TEXT NOT NULL,
          created_at TEXT NOT NULL
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS milestones (
          id TEXT PRIMARY KEY,
          goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          completed BOOLEAN NOT NULL DEFAULT FALSE,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          reminder_at TEXT NOT NULL DEFAULT '',
          reminder_sent BOOLEAN NOT NULL DEFAULT FALSE
        )
      `;
      await sql`ALTER TABLE tasks ADD COLUMN IF NOT EXISTS reminder_at TEXT NOT NULL DEFAULT ''`;
      await sql`ALTER TABLE tasks ADD COLUMN IF NOT EXISTS reminder_sent BOOLEAN NOT NULL DEFAULT FALSE`;
      await sql`
        CREATE TABLE IF NOT EXISTS push_subscriptions (
          endpoint TEXT PRIMARY KEY,
          keys_json TEXT NOT NULL,
          created_at TEXT NOT NULL
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS focus_sessions (
          id TEXT PRIMARY KEY,
          mode TEXT NOT NULL,
          duration_seconds INTEGER NOT NULL,
          started_at TEXT NOT NULL,
          ended_at TEXT NOT NULL,
          note TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS parking_lot (
          id TEXT PRIMARY KEY,
          content TEXT NOT NULL,
          source TEXT NOT NULL DEFAULT 'global',
          created_at TEXT NOT NULL
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS reflections (
          date TEXT PRIMARY KEY,
          notes TEXT NOT NULL DEFAULT '',
          mood TEXT NOT NULL DEFAULT 'calm',
          updated_at TEXT NOT NULL
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS scratchpad (
          id TEXT PRIMARY KEY,
          content TEXT NOT NULL DEFAULT '',
          updated_at TEXT NOT NULL
        )
      `;
    })().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}
