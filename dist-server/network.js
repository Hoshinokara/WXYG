// src/server/db.ts
import { Pool } from "pg";
var pool = null;
var schemaReady = false;
function connectionString() {
  const url = process.env.DATABASE_URL || process.env.DIRECT_URL;
  if (!url) {
    throw new Error("\u7F3A\u5C11 DATABASE_URL \u73AF\u5883\u53D8\u91CF");
  }
  return url;
}
function getPool() {
  if (!pool) {
    const url = connectionString();
    pool = new Pool({
      connectionString: url,
      max: 5,
      ssl: url.includes("neon.tech") ? { rejectUnauthorized: false } : void 0
    });
  }
  return pool;
}
async function ensureSchema(db) {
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
async function withDb(runner) {
  const client = await getPool().connect();
  try {
    if (!schemaReady) {
      await ensureSchema(client);
      schemaReady = true;
    }
    return await runner(client);
  } finally {
    client.release();
  }
}
async function runMigration() {
  const direct = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!direct) {
    throw new Error("\u7F3A\u5C11 DIRECT_URL \u73AF\u5883\u53D8\u91CF");
  }
  const migrationPool = new Pool({
    connectionString: direct,
    ssl: direct.includes("neon.tech") ? { rejectUnauthorized: false } : void 0
  });
  try {
    await ensureSchema(migrationPool);
    return "\u6570\u636E\u8868\u5DF2\u5C31\u7EEA";
  } finally {
    await migrationPool.end();
  }
}

// src/server/network.ts
var JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,PUT,POST,DELETE,OPTIONS",
  "access-control-allow-headers": "content-type"
};
var ok = (data) => ({
  statusCode: 200,
  headers: JSON_HEADERS,
  body: JSON.stringify({ ok: true, data })
});
var fail = (statusCode, message) => ({
  statusCode,
  headers: JSON_HEADERS,
  body: JSON.stringify({ ok: false, message })
});
var toTextArray = (value) => Array.isArray(value) ? value.map((item) => String(item)).filter(Boolean) : [];
var toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
function normalizeMember(input) {
  const now = Date.now();
  return {
    id: String(input.id || `m_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`),
    name: String(input.name || "\u672A\u547D\u540D\u4F19\u4F34").slice(0, 60),
    avatar: String(input.avatar || ""),
    games: toTextArray(input.games),
    freeTime: toTextArray(input.freeTime),
    personality: String(input.personality || "").slice(0, 40),
    categories: toTextArray(input.categories),
    note: String(input.note || "").slice(0, 4e3),
    x: toNumber(input.x),
    y: toNumber(input.y),
    createdAt: toNumber(input.createdAt, now),
    updatedAt: toNumber(input.updatedAt, now)
  };
}
function parseBody(raw) {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof raw === "object" ? raw : {};
}
function mapMember(row) {
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    avatar: String(row.avatar ?? ""),
    games: toTextArray(row.games),
    freeTime: toTextArray(row.free_time),
    personality: String(row.personality ?? ""),
    categories: toTextArray(row.categories),
    note: String(row.note ?? ""),
    x: toNumber(row.x),
    y: toNumber(row.y),
    createdAt: toNumber(row.created_at),
    updatedAt: toNumber(row.updated_at)
  };
}
async function handler(request) {
  const method = (request.method || "GET").toUpperCase();
  if (method === "OPTIONS") {
    return { statusCode: 204, headers: JSON_HEADERS, body: "" };
  }
  try {
    const body = parseBody(request.body);
    if (method === "GET") {
      const snapshot = await withDb(async (db) => {
        const members = await db.query(
          `SELECT id, name, avatar, games, free_time, personality, categories, note, x, y, created_at, updated_at
           FROM wxyg_members ORDER BY created_at ASC`
        );
        const links = await db.query(
          `SELECT id, from_member, to_member, label FROM wxyg_links ORDER BY created_at ASC`
        );
        return {
          members: members.rows.map(mapMember),
          links: links.rows.map((row) => ({
            id: String(row.id),
            from: String(row.from_member),
            to: String(row.to_member),
            label: String(row.label ?? "")
          })),
          updatedAt: Date.now()
        };
      });
      return ok(snapshot);
    }
    if (method === "PUT" || method === "POST") {
      const rawMembers = Array.isArray(body.members) ? body.members : [];
      const rawLinks = Array.isArray(body.links) ? body.links : [];
      const members = rawMembers.map(normalizeMember);
      const memberIds = new Set(members.map((member) => member.id));
      const now = Date.now();
      const links = rawLinks.map((link) => ({
        id: String(link.id || `l_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`),
        from: String(link.from || ""),
        to: String(link.to || ""),
        label: String(link.label || "").slice(0, 40)
      })).filter(
        (link) => link.from && link.to && link.from !== link.to && memberIds.has(link.from) && memberIds.has(link.to)
      );
      const result = await withDb(async (db) => {
        await db.query(`DELETE FROM wxyg_links`);
        await db.query(`DELETE FROM wxyg_members`);
        for (const member of members) {
          await db.query(
            `INSERT INTO wxyg_members
              (id, name, avatar, games, free_time, personality, categories, note, x, y, created_at, updated_at)
             VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7::jsonb,$8,$9,$10,$11,$12)`,
            [
              member.id,
              member.name,
              member.avatar,
              JSON.stringify(member.games),
              JSON.stringify(member.freeTime),
              member.personality,
              JSON.stringify(member.categories),
              member.note,
              member.x,
              member.y,
              member.createdAt,
              member.updatedAt
            ]
          );
        }
        for (const link of links) {
          await db.query(
            `INSERT INTO wxyg_links (id, from_member, to_member, label, created_at)
             VALUES ($1,$2,$3,$4,$5)`,
            [link.id, link.from, link.to, link.label, now]
          );
        }
        return { members: members.length, links: links.length };
      });
      return ok(result);
    }
    if (method === "DELETE") {
      await withDb(async (db) => {
        await db.query(`DELETE FROM wxyg_links`);
        await db.query(`DELETE FROM wxyg_members`);
      });
      return ok({ members: 0, links: 0 });
    }
    return fail(405, "\u4E0D\u652F\u6301\u7684\u65B9\u6CD5");
  } catch (error) {
    const message = error instanceof Error ? error.message : "\u672A\u77E5\u9519\u8BEF";
    return fail(500, `\u6570\u636E\u5E93\u8BBF\u95EE\u5931\u8D25\uFF1A${message}`);
  }
}
async function migrate() {
  return runMigration();
}
export {
  handler,
  migrate
};
