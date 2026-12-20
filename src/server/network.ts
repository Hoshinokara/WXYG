import { runMigration, withDb } from "./db.js";

type MemberInput = {
  id?: string;
  name?: string;
  avatar?: string;
  games?: unknown;
  freeTime?: unknown;
  personality?: string;
  categories?: unknown;
  note?: string;
  x?: number;
  y?: number;
  createdAt?: number;
  updatedAt?: number;
};

type LinkInput = { id?: string; from?: string; to?: string; label?: string };

type ApiRequest = {
  method?: string;
  url?: string;
  body?: unknown;
};

type ApiResponse = {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
};

const JSON_HEADERS: Record<string, string> = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,PUT,POST,DELETE,OPTIONS",
  "access-control-allow-headers": "content-type",
};

const ok = (data: unknown): ApiResponse => ({
  statusCode: 200,
  headers: JSON_HEADERS,
  body: JSON.stringify({ ok: true, data }),
});

const fail = (statusCode: number, message: string): ApiResponse => ({
  statusCode,
  headers: JSON_HEADERS,
  body: JSON.stringify({ ok: false, message }),
});

const toTextArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.map((item) => String(item)).filter(Boolean) : [];

const toNumber = (value: unknown, fallback = 0): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

function normalizeMember(input: MemberInput) {
  const now = Date.now();
  return {
    id: String(input.id || `m_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`),
    name: String(input.name || "未命名伙伴").slice(0, 60),
    avatar: String(input.avatar || ""),
    games: toTextArray(input.games),
    freeTime: toTextArray(input.freeTime),
    personality: String(input.personality || "").slice(0, 40),
    categories: toTextArray(input.categories),
    note: String(input.note || "").slice(0, 4000),
    x: toNumber(input.x),
    y: toNumber(input.y),
    createdAt: toNumber(input.createdAt, now),
    updatedAt: toNumber(input.updatedAt, now),
  };
}

function parseBody(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}

function mapMember(row: Record<string, unknown>) {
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
    updatedAt: toNumber(row.updated_at),
  };
}

export async function handler(request: ApiRequest): Promise<ApiResponse> {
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
           FROM wxyg_members ORDER BY created_at ASC`,
        );
        const links = await db.query(
          `SELECT id, from_member, to_member, label FROM wxyg_links ORDER BY created_at ASC`,
        );
        return {
          members: (members.rows as Record<string, unknown>[]).map(mapMember),
          links: (links.rows as Record<string, unknown>[]).map((row) => ({
            id: String(row.id),
            from: String(row.from_member),
            to: String(row.to_member),
            label: String(row.label ?? ""),
          })),
          updatedAt: Date.now(),
        };
      });
      return ok(snapshot);
    }

    if (method === "PUT" || method === "POST") {
      const rawMembers = Array.isArray(body.members) ? (body.members as MemberInput[]) : [];
      const rawLinks = Array.isArray(body.links) ? (body.links as LinkInput[]) : [];
      const members = rawMembers.map(normalizeMember);
      const memberIds = new Set(members.map((member) => member.id));
      const now = Date.now();
      const links = rawLinks
        .map((link) => ({
          id: String(link.id || `l_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`),
          from: String(link.from || ""),
          to: String(link.to || ""),
          label: String(link.label || "").slice(0, 40),
        }))
        .filter(
          (link) =>
            link.from &&
            link.to &&
            link.from !== link.to &&
            memberIds.has(link.from) &&
            memberIds.has(link.to),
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
              member.updatedAt,
            ],
          );
        }
        for (const link of links) {
          await db.query(
            `INSERT INTO wxyg_links (id, from_member, to_member, label, created_at)
             VALUES ($1,$2,$3,$4,$5)`,
            [link.id, link.from, link.to, link.label, now],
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

    return fail(405, "不支持的方法");
  } catch (error) {
    const message = error instanceof Error ? error.message : "未知错误";
    return fail(500, `数据库访问失败：${message}`);
  }
}

/** 建表与迁移入口，使用 DIRECT_URL 直连数据库。 */
export async function migrate(): Promise<string> {
  return runMigration();
}
