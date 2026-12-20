import { Pool } from "pg";

type Queryable = {
  query: (text: string, values?: unknown[]) => Promise<{ rows: unknown[] }>;
};

let pool: Pool | null = null;
let schemaReady = false;

function connectionString(): string {
  const url = process.env.DATABASE_URL || process.env.DIRECT_URL;
  if (!url) {
    throw new Error("缺少 DATABASE_URL 环境变量");
  }
  return url;
}

/** 连接池只在服务端创建，前端包中不会出现任何连接字符串。 */
export function getPool(): Pool {
  if (!pool) {
    const url = connectionString();
    pool = new Pool({
      connectionString: url,
      max: 5,
      ssl: url.includes("neon.tech") ? { rejectUnauthorized: false } : undefined,
    });
  }
  return pool;
}

export async function ensureSchema(db: Queryable): Promise<void> {
  await db.query(`
    CREATE TABLE IF NOT EXISTS wxyg_members (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      avatar TEXT NOT NULL DEFAULT '',
      games JSONB NOT NULL DEFAULT '[]'::jsonb,
      free_time JSONB NOT NULL DEFAULT '[]'::jsonb,
      personality TEXT NOT NULL DEFAULT '',
      categories JSONB NOT NULL DEFAULT '[]'::jsonb,
      note TEXT NOT NULL DEFAULT '',
      x DOUBLE PRECISION NOT NULL DEFAULT 0,
      y DOUBLE PRECISION NOT NULL DEFAULT 0,
      created_at BIGINT NOT NULL DEFAULT 0,
      updated_at BIGINT NOT NULL DEFAULT 0
    )
  `);
  await db.query(`
    CREATE TABLE IF NOT EXISTS wxyg_links (
      id TEXT PRIMARY KEY,
      from_member TEXT NOT NULL,
      to_member TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      created_at BIGINT NOT NULL DEFAULT 0
    )
  `);
  await db.query(`
    CREATE TABLE IF NOT EXISTS wxyg_memos (
      id TEXT PRIMARY KEY,
      content TEXT NOT NULL DEFAULT '',
      created_at BIGINT NOT NULL DEFAULT 0,
      updated_at BIGINT NOT NULL DEFAULT 0
    )
  `);
  await db.query(`CREATE INDEX IF NOT EXISTS wxyg_members_name_idx ON wxyg_members (name)`);
  await db.query(`CREATE INDEX IF NOT EXISTS wxyg_links_from_idx ON wxyg_links (from_member)`);
}

export async function withDb<T>(runner: (db: Queryable) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    if (!schemaReady) {
      await ensureSchema(client as unknown as Queryable);
      schemaReady = true;
    }
    return await runner(client as unknown as Queryable);
  } finally {
    client.release();
  }
}

/** 建表与数据迁移走 DIRECT_URL 直连，运行期读写走连接池。 */
export async function runMigration(): Promise<string> {
  const direct = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!direct) {
    throw new Error("缺少 DIRECT_URL 环境变量");
  }
  const migrationPool = new Pool({
    connectionString: direct,
    ssl: direct.includes("neon.tech") ? { rejectUnauthorized: false } : undefined,
  });
  try {
    await ensureSchema(migrationPool as unknown as Queryable);
    return "数据表已就绪";
  } finally {
    await migrationPool.end();
  }
}
