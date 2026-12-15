import { Pool } from 'pg';
import { SCHEMA_SQL } from './schema-sql';
import { seedAll } from './seed';

const g = globalThis;

function makePool() {
  let url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set. Copy .env.example to .env.local and add your Postgres URL.');
  const local = /localhost|127\.0\.0\.1/.test(url);
  try {
    // Remove sslmode from the URL so our explicit ssl setting wins (works with Neon, Supabase, Aiven).
    const u = new URL(url);
    u.searchParams.delete('sslmode');
    url = u.toString();
  } catch {}
  const noSsl = local || process.env.DATABASE_SSL === 'false';
  return new Pool({
    connectionString: url,
    ssl: noSsl ? false : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 20000,
    connectionTimeoutMillis: 15000,
  });
}

export const pool = () => (g.__pgPool ||= makePool());
export const query = (text, params) => pool().query(text, params);

/** Run fn(client) inside a transaction. */
export async function tx(fn) {
  const c = await pool().connect();
  try {
    await c.query('BEGIN');
    const out = await fn(c);
    await c.query('COMMIT');
    return out;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

async function init() {
  const c = await pool().connect();
  try {
    await c.query('SELECT pg_advisory_lock(727001)').catch(() => {});
    await c.query(SCHEMA_SQL); // idempotent
    const { rows } = await c.query('SELECT COUNT(*)::int AS n FROM users');
    if (!rows[0].n) await seedAll(c);
  } finally {
    await c.query('SELECT pg_advisory_unlock(727001)').catch(() => {});
    c.release();
  }
}

/** Creates tables + seed data on first use (memoised per server instance). */
export function ensureDb() {
  if (!g.__dbReady) {
    g.__dbReady = init().catch((e) => {
      g.__dbReady = null;
      throw e;
    });
  }
  return g.__dbReady;
}
