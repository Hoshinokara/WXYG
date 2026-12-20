export type Member = {
  id: string;
  name: string;
  avatar: string;
  games: string[];
  freeTime: string[];
  personality: string;
  categories: string[];
  note: string;
  x: number;
  y: number;
  createdAt: number;
  updatedAt: number;
};

export type MemberLink = {
  id: string;
  from: string;
  to: string;
  label: string;
};

export type RelationPayload = {
  members: Member[];
  links: MemberLink[];
  updatedAt: number;
};

export const MAX_AVATAR_BYTES = 10 * 1024 * 1024;

const uid = () =>
  `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

export const createId = uid;

export function createMember(partial: Partial<Member> = {}): Member {
  const now = Date.now();
  return {
    id: partial.id || uid(),
    name: partial.name || "新伙伴",
    avatar: partial.avatar || "",
    games: partial.games || [],
    freeTime: partial.freeTime || [],
    personality: partial.personality || "",
    categories: partial.categories || [],
    note: partial.note || "",
    x: typeof partial.x === "number" ? partial.x : 120 + Math.random() * 260,
    y: typeof partial.y === "number" ? partial.y : 100 + Math.random() * 220,
    createdAt: partial.createdAt || now,
    updatedAt: partial.updatedAt || now,
  };
}

/** 根据填写的信息推导分类，同名分类在数组里自然去重（自动加减）。 */
export function deriveCategories(member: {
  games: string[];
  freeTime: string[];
  personality: string;
}): string[] {
  const next = new Set<string>();
  if (member.games.length > 0) next.add("开黑核心");
  if (member.freeTime.some((t) => t.includes("周末"))) next.add("周末常驻");
  if (["气氛组", "陪玩型", "冲锋型"].includes(member.personality)) next.add("气氛担当");
  if (["指挥型", "技术流"].includes(member.personality)) next.add("技术指导");
  if (member.freeTime.includes("随缘在线")) next.add("偶尔路过");
  if (member.personality === "陪玩型" || member.games.includes("其他")) next.add("新朋友");
  return Array.from(next);
}

export function toggleValue(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function avatarText(member: Member): string {
  return (member.name || "?").trim().slice(0, 1).toUpperCase();
}

export function matchesSearch(member: Member, keyword: string): boolean {
  const query = keyword.trim().toLowerCase();
  if (!query) return true;
  const haystack = [
    member.name,
    member.note,
    member.personality,
    ...member.games,
    ...member.freeTime,
    ...member.categories,
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

/** 复制文本：优先使用剪贴板 API，失败时回退到隐藏文本框。 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 回退方案 */
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function memberProfileText(member: Member): string {
  return [
    `名称：${member.name}`,
    `主要游戏：${member.games.join("、") || "未填写"}`,
    `日常空余时间：${member.freeTime.join("、") || "未填写"}`,
    `性格：${member.personality || "未填写"}`,
    `分类：${member.categories.join("、") || "未填写"}`,
    member.note ? `备注：${member.note}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("请选择图片文件"));
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      reject(new Error("图片超过 10MB，请换一张更小的图片"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("图片读取失败，请重试"));
    reader.readAsDataURL(file);
  });
}

/** 压缩头像：把大图缩到 512px 内，避免同步体过大。 */
export function compressAvatar(dataUrl: string, maxSize = 512): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.86));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
