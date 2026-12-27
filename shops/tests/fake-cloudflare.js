// Stand-ins for Cloudflare's database, photo storage and file server, so tests run
// anywhere with no account. The database is real SQLite, which is what D1 runs.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, existsSync } from 'node:fs';
import { hashPassword } from '../set-password.js';

const root = new URL('../../', import.meta.url);
const SALTS = { admin: Buffer.alloc(16, 1), team: Buffer.alloc(16, 2) };
const FAST = 1000; // fewer rounds than the real thing, so tests stay quick

export function makeEnv(passwords = { admin: 'admin test password', team: 'team test password' }) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
  const prepare = (sql) => {
    let args = [];
    const statement = {
      bind(...values) { args = values; return statement; },
      run: async () => { sqlite.prepare(sql).run(...args); return { success: true }; },
      all: async () => ({ results: sqlite.prepare(sql).all(...args).map((r) => ({ ...r })) }),
      first: async () => { const row = sqlite.prepare(sql).get(...args); return row ? { ...row } : null; },
    };
    return statement;
  };
  const files = new Map();
  return {
    SHOPS_ADMIN_HASH: hashPassword(passwords.admin, SALTS.admin, FAST),
    SHOPS_TEAM_HASH: hashPassword(passwords.team, SALTS.team, FAST),
    SHOPS_DB: { prepare, batch: async (list) => { for (const s of list) await s.run(); } },
    SHOPS_PHOTOS: {
      files,
      put: async (key, value) => { files.set(key, value); },
      get: async (key) => (files.has(key) ? { body: files.get(key) } : null),
      delete: async (keys) => { for (const k of [keys].flat()) files.delete(k); },
    },
    ASSETS: { fetch: async (req) => {
      const file = new URL(`.${new URL(req.url).pathname}`, root);
      return existsSync(file) ? new Response(readFileSync(file)) : new Response('missing', { status: 404 });
    } },
  };
}
