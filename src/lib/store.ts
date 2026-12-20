import type { Member, MemberLink, RelationPayload } from "./members";
import { createMember } from "./members";

const LOCAL_KEY = "wxyg-network-state-v1";

export type SyncMode = "cloud" | "local";

/** 静态站点与后端接口同域部署时默认走 /api，可通过 VITE_API_BASE_URL 覆盖。 */
const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

function sanitizeMembers(value: unknown): Member[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) =>
      createMember({
        id: String(item.id || ""),
        name: String(item.name || "新伙伴"),
        avatar: String(item.avatar || ""),
        games: Array.isArray(item.games) ? item.games.map(String) : [],
        freeTime: Array.isArray(item.free_time ?? item.freeTime)
          ? ((item.free_time ?? item.freeTime) as unknown[]).map(String)
          : [],
        personality: String(item.personality || ""),
        categories: Array.isArray(item.categories) ? item.categories.map(String) : [],
        note: String(item.note || ""),
        x: Number(item.x) || 0,
        y: Number(item.y) || 0,
        createdAt: Number(item.created_at ?? item.createdAt) || Date.now(),
        updatedAt: Number(item.updated_at ?? item.updatedAt) || Date.now(),
      }),
    )
    .filter((member) => member.id);
}

function sanitizeLinks(value: unknown): MemberLink[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => ({
      id: String(item.id || ""),
      from: String(item.from_member ?? item.from ?? ""),
      to: String(item.to_member ?? item.to ?? ""),
      label: String(item.label || ""),
    }))
    .filter((link) => link.id && link.from && link.to);
}

export function sanitizePayload(value: unknown): RelationPayload | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const members = sanitizeMembers(record.members);
  const validIds = new Set(members.map((member) => member.id));
  const links = sanitizeLinks(record.links).filter(
    (link) => validIds.has(link.from) && validIds.has(link.to),
  );
  return {
    members,
    links,
    updatedAt: Number(record.updatedAt ?? record.updated_at) || Date.now(),
  };
}

export function readLocal(): RelationPayload | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return null;
    return sanitizePayload(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeLocal(payload: RelationPayload): void {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(payload));
  } catch {
    /* 本地配额不足时忽略，云端仍是主数据源 */
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers || {}) },
  });
  if (!response.ok) {
    throw new Error(`接口返回 ${response.status}`);
  }
  return (await response.json()) as T;
}

/** 读取全量关系网；云端不可用时回退本地缓存，保证页面仍可操作。 */
export async function loadNetwork(): Promise<{ payload: RelationPayload | null; mode: SyncMode }> {
  const local = readLocal();
  try {
    const data = await request<{ ok: boolean; data: RelationPayload }>("/api/network");
    const payload = sanitizePayload(data.data);
    if (payload) {
      writeLocal(payload);
      return { payload, mode: "cloud" };
    }
  } catch {
    /* 回退本地 */
  }
  return { payload: local, mode: "local" };
}

/** 保存全量关系网（成员 + 连线）到云端数据库。 */
export async function saveNetwork(payload: RelationPayload): Promise<SyncMode> {
  writeLocal(payload);
  try {
    await request<{ ok: boolean }>("/api/network", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return "cloud";
  } catch {
    return "local";
  }
}

export function emptyPayload(): RelationPayload {
  return { members: [], links: [], updatedAt: Date.now() };
}
