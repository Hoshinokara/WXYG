import { useMemo } from "react";
import { Hash, Users } from "lucide-react";
import { categoryPalette } from "../data/site";
import type { Member } from "../lib/members";

type Props = {
  members: Member[];
  activeCategory: string | null;
  onSelectCategory: (category: string | null) => void;
};

export function CategorySummary({ members, activeCategory, onSelectCategory }: Props) {
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    members.forEach((member) => {
      member.categories.forEach((category) => {
        map.set(category, (map.get(category) || 0) + 1);
      });
    });
    return map;
  }, [members]);

  const entries = useMemo(() => {
    const known = categoryPalette.map((item) => ({
      name: item.name,
      color: item.color,
      count: counts.get(item.name) || 0,
    }));
    const extras = Array.from(counts.keys())
      .filter((name) => !categoryPalette.some((item) => item.name === name))
      .map((name) => ({ name, color: "#94b8d8", count: counts.get(name) || 0 }));
    return [...known, ...extras];
  }, [counts]);

  return (
    <section className="rounded-[28px] border border-white/70 bg-white/75 p-5 shadow-[0_18px_45px_-32px_rgba(120,160,200,0.8)] backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Hash className="h-4 w-4 text-sky-400" />
          分类自动统计
        </h2>
        <span className="flex items-center gap-1 rounded-full bg-slate-50 px-2.5 py-1 text-[11px] text-slate-500">
          <Users className="h-3 w-3" />
          共 {members.length} 位
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {entries.map((entry) => {
          const active = activeCategory === entry.name;
          return (
            <button
              key={entry.name}
              type="button"
              onClick={() => onSelectCategory(active ? null : entry.name)}
              className={`group flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left transition ${
                active
                  ? "border-sky-300 bg-sky-50/80"
                  : entry.count === 0
                    ? "border-slate-100 bg-white/60 hover:border-slate-200"
                    : "border-slate-100 bg-white hover:border-sky-200 hover:shadow-sm"
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: entry.color }}
                />
                <span
                  className={`truncate text-xs ${
                    entry.count === 0 ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  {entry.name}
                </span>
              </span>
              <span
                className="shrink-0 rounded-full px-1.5 text-[11px] font-semibold tabular-nums"
                style={{ color: entry.color }}
              >
                {entry.count}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] leading-5 text-slate-400">
        分类随档案内容自动增减，点击标签可以筛选关系网中的人物。
      </p>
    </section>
  );
}
