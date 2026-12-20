import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Link2,
  Maximize2,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Unlink,
  X,
} from "lucide-react";
import {
  copyText,
  memberProfileText,
  matchesSearch,
  avatarText,
  type Member,
  type MemberLink,
} from "../lib/members";
import { siteConfig } from "../data/site";

type BoardMember = Member & { highlight?: boolean };

type Props = {
  members: BoardMember[];
  links: MemberLink[];
  selectedId: string | null;
  linkMode: boolean;
  onSelect: (id: string | null) => void;
  onMove: (id: string, x: number, y: number) => void;
  onDragEnd: () => void;
  onToggleLinkMode: () => void;
  onConnect: (from: string, to: string) => void;
  onRemoveLink: (linkId: string) => void;
  onEdit: (member: Member) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
  onAutoLayout: () => void;
  onToast: (text: string) => void;
};

const CARD = 96;

export function NetworkBoard({
  members,
  links,
  selectedId,
  linkMode,
  onSelect,
  onMove,
  onDragEnd,
  onToggleLinkMode,
  onConnect,
  onRemoveLink,
  onEdit,
  onDelete,
  onAdd,
  onAutoLayout,
  onToast,
}: Props) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ id: string; offsetX: number; offsetY: number; moved: boolean } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [keyword, setKeyword] = useState("");
  const [scale, setScale] = useState(1);
  const [pendingFrom, setPendingFrom] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const memberMap = useMemo(() => {
    const map = new Map<string, BoardMember>();
    members.forEach((member) => map.set(member.id, member));
    return map;
  }, [members]);

  const visibleIds = useMemo(() => {
    const hits = members.filter((member) => matchesSearch(member, keyword)).map((m) => m.id);
    return new Set(hits);
  }, [members, keyword]);

  const selected = selectedId ? memberMap.get(selectedId) ?? null : null;

  useEffect(() => {
    if (!linkMode) setPendingFrom(null);
  }, [linkMode]);

  const flash = useCallback(
    (key: string) => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 1400);
    },
    [],
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>, member: BoardMember) => {
    if (event.button !== 0) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pointerX = (event.clientX - rect.left) / scale;
    const pointerY = (event.clientY - rect.top) / scale;
    dragRef.current = {
      id: member.id,
      offsetX: pointerX - member.x,
      offsetY: pointerY - member.y,
      moved: false,
    };
    setDraggingId(member.id);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!drag || !rect) return;
    const nextX = (event.clientX - rect.left) / scale - drag.offsetX;
    const nextY = (event.clientY - rect.top) / scale - drag.offsetY;
    if (Math.abs(nextX - (memberMap.get(drag.id)?.x ?? nextX)) > 1 || Math.abs(nextY - (memberMap.get(drag.id)?.y ?? nextY)) > 1) {
      drag.moved = true;
    }
    onMove(drag.id, Math.max(0, nextX), Math.max(0, nextY));
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLButtonElement>, member: Member) => {
    const drag = dragRef.current;
    dragRef.current = null;
    setDraggingId(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (drag?.moved) {
      onDragEnd();
      return;
    }

    if (linkMode) {
      if (!pendingFrom) {
        setPendingFrom(member.id);
        onToast(`已选择「${member.name}」，再点一位伙伴即可连线`);
        return;
      }
      if (pendingFrom === member.id) {
        setPendingFrom(null);
        return;
      }
      onConnect(pendingFrom, member.id);
      setPendingFrom(null);
      return;
    }
    onSelect(selectedId === member.id ? null : member.id);
  };

  const copyField = async (label: string, value: string, key: string) => {
    if (!value) {
      onToast(`${label}还没有填写`);
      return;
    }
    const ok = await copyText(value);
    onToast(ok ? `已复制${label}` : "复制失败，请手动选择文本");
    if (ok) flash(key);
  };

  const copyAll = async (member: Member) => {
    const ok = await copyText(memberProfileText(member));
    onToast(ok ? `已复制「${member.name}」的完整信息` : "复制失败，请手动选择文本");
    if (ok) flash("all");
  };

  return (
    <section className="relative overflow-hidden rounded-[32px] border border-white/70 bg-white/70 p-4 shadow-[0_20px_60px_-30px_rgba(120,160,200,0.55)] backdrop-blur-xl sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="搜索名称、游戏、性格或分类"
            className="h-11 w-full rounded-2xl border border-slate-200 bg-white/85 pl-11 pr-9 text-sm text-slate-700 outline-none transition focus:border-sky-300 focus:ring-4 focus:ring-sky-100"
          />
          {keyword && (
            <button
              type="button"
              onClick={() => setKeyword("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              aria-label="清空搜索"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleLinkMode}
            className={`inline-flex h-11 items-center gap-2 rounded-2xl px-4 text-sm font-medium transition ${
              linkMode
                ? "bg-sky-500 text-white shadow-lg shadow-sky-200"
                : "border border-slate-200 bg-white text-slate-600 hover:border-sky-200 hover:text-sky-600"
            }`}
          >
            <Link2 className="h-4 w-4" />
            {linkMode ? "连线中" : "连线模式"}
          </button>
          <button
            type="button"
            onClick={onAutoLayout}
            className="inline-flex h-11 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600 transition hover:border-emerald-200 hover:text-emerald-600"
          >
            <RefreshCw className="h-4 w-4" />
            自动排布
          </button>
          <div className="flex h-11 items-center gap-1 rounded-2xl border border-slate-200 bg-white px-2">
            <button
              type="button"
              onClick={() => setScale((value) => Math.max(0.6, Number((value - 0.1).toFixed(2))))}
              className="rounded-xl p-1.5 text-slate-500 transition hover:bg-slate-100"
              aria-label="缩小画布"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-11 text-center text-xs tabular-nums text-slate-500">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setScale((value) => Math.min(1.6, Number((value + 0.1).toFixed(2))))}
              className="rounded-xl p-1.5 text-slate-500 transition hover:bg-slate-100"
              aria-label="放大画布"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1 text-xs text-slate-400">
          <Sparkles className="h-3.5 w-3.5" />
          常用提示词
        </span>
        {siteConfig.promptChips.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => setKeyword(chip)}
            className={`rounded-full border px-3 py-1 text-xs transition ${
              keyword === chip
                ? "border-sky-300 bg-sky-50 text-sky-600"
                : "border-slate-200 bg-white/80 text-slate-500 hover:border-sky-200 hover:text-sky-600"
            }`}
          >
            {chip}
          </button>
        ))}
      </div>

      <div
        ref={canvasRef}
        className="relative mt-4 h-[560px] overflow-auto rounded-3xl border border-slate-100 bg-[radial-gradient(circle_at_18%_20%,rgba(186,230,253,0.55),transparent_45%),radial-gradient(circle_at_80%_15%,rgba(253,230,190,0.5),transparent_45%),radial-gradient(circle_at_55%_85%,rgba(209,250,229,0.5),transparent_45%)] bg-slate-50/60"
      >
        <div
          className="relative"
          style={{ width: 1500 * scale, height: 900 * scale }}
        >
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{ width: 1500, height: 900, transform: `scale(${scale})` }}
          >
            <svg className="pointer-events-none absolute inset-0 h-full w-full">
              {links.map((link) => {
                const from = memberMap.get(link.from);
                const to = memberMap.get(link.to);
                if (!from || !to) return null;
                const active = linkMode
                  ? pendingFrom === link.from || pendingFrom === link.to
                  : selectedId === link.from || selectedId === link.to;
                const x1 = from.x + CARD / 2;
                const y1 = from.y + CARD / 2;
                const x2 = to.x + CARD / 2;
                const y2 = to.y + CARD / 2;
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2;
                const faded = keyword.length > 0 && !(visibleIds.has(from.id) && visibleIds.has(to.id));
                return (
                  <g key={link.id} opacity={faded ? 0.18 : 1}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={active ? "#38bdf8" : "#9fc7e8"}
                      strokeWidth={active ? 3 : 2}
                      strokeLinecap="round"
                      strokeDasharray={active ? "0" : "6 6"}
                    />
                    {link.label && (
                      <text
                        x={midX}
                        y={midY - 6}
                        textAnchor="middle"
                        className="select-none"
                        fill="#6b8fb3"
                        fontSize="11"
                      >
                        {link.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {members.map((member) => {
              const isSelected = selectedId === member.id;
              const isPending = pendingFrom === member.id;
              const dimmed =
                (keyword.length > 0 && !visibleIds.has(member.id)) || member.highlight === false;
              return (
                <button
                  key={member.id}
                  type="button"
                  onPointerDown={(event) => handlePointerDown(event, member)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={(event) => handlePointerUp(event, member)}
                  className={`group absolute flex flex-col items-center transition-opacity duration-300 ${
                    dimmed ? "opacity-25" : "opacity-100"
                  }`}
                  style={{
                    left: member.x,
                    top: member.y,
                    width: CARD,
                    cursor: linkMode ? "crosshair" : draggingId === member.id ? "grabbing" : "grab",
                    transition: draggingId === member.id ? "none" : "left 260ms ease, top 260ms ease",
                    touchAction: "none",
                  }}
                  aria-label={`${member.name}的头像卡片`}
                >
                  <span
                    className={`relative flex h-[84px] w-[84px] items-center justify-center overflow-hidden rounded-full border-[3px] bg-white shadow-[0_10px_25px_-12px_rgba(120,160,200,0.8)] transition-all duration-300 ${
                      isSelected || isPending
                        ? "border-sky-400 ring-4 ring-sky-100"
                        : "border-white group-hover:border-sky-200 group-hover:shadow-[0_16px_30px_-14px_rgba(120,160,200,0.9)]"
                    } ${draggingId === member.id ? "scale-[1.06]" : "scale-100"}`}
                  >
                    {member.avatar ? (
                      <img
                        src={member.avatar}
                        alt={`${member.name}的头像`}
                        className="h-full w-full object-cover"
                        draggable={false}
                      />
                    ) : (
                      <span className="text-2xl font-semibold text-sky-400">{avatarText(member)}</span>
                    )}
                  </span>
                  <span className="mt-1.5 max-w-[92px] truncate rounded-full bg-white/85 px-2 py-0.5 text-[11px] font-medium text-slate-600 shadow-sm">
                    {member.name}
                  </span>
                </button>
              );
            })}

            {members.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="rounded-3xl border border-dashed border-sky-200 bg-white/80 px-8 py-10 text-center">
                  <p className="text-sm font-medium text-slate-600">关系网还是空的</p>
                  <p className="mt-1 text-xs text-slate-400">先添加第一位伙伴，再拖拽连线</p>
                  <button
                    type="button"
                    onClick={onAdd}
                    className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-sky-500 px-4 py-2 text-sm text-white transition hover:bg-sky-600"
                  >
                    <Plus className="h-4 w-4" />
                    添加伙伴
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-400">
        <Maximize2 className="h-3.5 w-3.5" />
        {linkMode
          ? "连线模式：依次点击两张头像卡片建立关系，再点一次可取消选择。"
          : "点击头像卡片查看完整资料；按住卡片拖动即可改变位置。"}
      </p>

      {selected && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/20 p-3 backdrop-blur-sm sm:items-center">
          <div className="w-full max-w-md animate-[popIn_220ms_ease-out] rounded-3xl border border-white bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 border-sky-100 bg-sky-50">
                  {selected.avatar ? (
                    <img src={selected.avatar} alt={`${selected.name}的头像`} className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-lg font-semibold text-sky-400">{avatarText(selected)}</span>
                  )}
                </span>
                <div>
                  <h3 className="text-lg font-semibold text-slate-800">{selected.name}</h3>
                  <p className="text-xs text-slate-400">最近更新 · {new Date(selected.updatedAt).toLocaleString("zh-CN")}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelect(null)}
                className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label="关闭资料卡"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <DetailRow
                label="主要游玩游戏"
                values={selected.games}
                copied={copiedKey === "games"}
                onCopy={() => copyField("游戏", selected.games.join("、"), "games")}
              />
              <DetailRow
                label="日常空余时间"
                values={selected.freeTime}
                copied={copiedKey === "time"}
                onCopy={() => copyField("空闲时间", selected.freeTime.join("、"), "time")}
              />
              <DetailRow
                label="性格"
                values={selected.personality ? [selected.personality] : []}
                copied={copiedKey === "personality"}
                onCopy={() => copyField("性格", selected.personality, "personality")}
              />
              <DetailRow
                label="分类"
                values={selected.categories}
                copied={copiedKey === "categories"}
                onCopy={() => copyField("分类", selected.categories.join("、"), "categories")}
              />
              {selected.note && (
                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-400">备注</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{selected.note}</p>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => copyAll(selected)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-sky-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-sky-600"
              >
                {copiedKey === "all" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                复制全部信息
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelect(null);
                  onEdit(selected);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-sm text-slate-600 transition hover:border-sky-200 hover:text-sky-600"
              >
                <Pencil className="h-4 w-4" />
                编辑
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`确定要删除「${selected.name}」吗？`)) {
                    onDelete(selected.id);
                    onSelect(null);
                  }
                }}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-100 px-4 py-2.5 text-sm text-rose-500 transition hover:bg-rose-50"
              >
                <Trash2 className="h-4 w-4" />
                删除
              </button>
            </div>

            <LinkedPanel
              selected={selected}
              links={links}
              memberMap={memberMap}
              onRemoveLink={onRemoveLink}
            />
          </div>
        </div>
      )}
    </section>
  );
}

function DetailRow({
  label,
  values,
  copied,
  onCopy,
}: {
  label: string;
  values: string[];
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl bg-slate-50 p-3">
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-slate-400">{label}</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {values.length > 0 ? (
            values.map((value) => (
              <span key={value} className="rounded-full bg-white px-2 py-0.5 text-xs text-slate-600 shadow-sm">
                {value}
              </span>
            ))
          ) : (
            <span className="text-xs text-slate-400">未填写</span>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onCopy}
        className="shrink-0 rounded-xl border border-slate-200 bg-white p-1.5 text-slate-400 transition hover:border-sky-200 hover:text-sky-500"
        aria-label={`复制${label}`}
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

function LinkedPanel({
  selected,
  links,
  memberMap,
  onRemoveLink,
}: {
  selected: Member;
  links: MemberLink[];
  memberMap: Map<string, Member>;
  onRemoveLink: (id: string) => void;
}) {
  const related = links.filter((link) => link.from === selected.id || link.to === selected.id);
  if (related.length === 0) {
    return <p className="mt-4 text-center text-xs text-slate-400">还没有连线，打开连线模式即可添加关系。</p>;
  }
  return (
    <div className="mt-4 rounded-2xl border border-slate-100 p-3">
      <p className="text-[11px] font-medium text-slate-400">已连接（{related.length}）</p>
      <ul className="mt-2 space-y-1.5">
        {related.map((link) => {
          const otherId = link.from === selected.id ? link.to : link.from;
          const other = memberMap.get(otherId);
          return (
            <li key={link.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-2.5 py-1.5">
              <span className="text-xs text-slate-600">
                {other?.name ?? "已移除伙伴"}
                {link.label ? <span className="ml-1 text-slate-400">· {link.label}</span> : null}
              </span>
              <button
                type="button"
                onClick={() => onRemoveLink(link.id)}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-white hover:text-rose-500"
                aria-label="断开这条连线"
              >
                <Unlink className="h-3.5 w-3.5" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
