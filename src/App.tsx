import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CloudCheck,
  CloudOff,
  Copy,
  Network,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { CategorySummary } from "./components/CategorySummary";
import { MemberEditor } from "./components/MemberEditor";
import { NetworkBoard } from "./components/NetworkBoard";
import { guideSteps, siteConfig } from "./data/site";
import {
  avatarText,
  copyText,
  createId,
  matchesSearch,
  memberProfileText,
  type Member,
  type MemberLink,
} from "./lib/members";
import { loadNetwork, saveNetwork, type SyncMode } from "./lib/store";

type Tab = "network" | "manage" | "guide";

export function App() {
  const [tab, setTab] = useState<Tab>("network");
  const [members, setMembers] = useState<Member[]>([]);
  const [links, setLinks] = useState<MemberLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<SyncMode>("cloud");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Member | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [linkMode, setLinkMode] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast((current) => (current === text ? null : current)), 2200);
  };

  useEffect(() => {
    let alive = true;
    loadNetwork()
      .then((result) => {
        if (!alive) return;
        if (result.payload) {
          setMembers(result.payload.members);
          setLinks(result.payload.links);
        }
        setMode(result.mode);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const persist = async (nextMembers: Member[], nextLinks: MemberLink[]) => {
    setMembers(nextMembers);
    setLinks(nextLinks);
    const result = await saveNetwork({
      members: nextMembers,
      links: nextLinks,
      updatedAt: Date.now(),
    });
    setMode(result);
    if (result === "local") {
      showToast("云端暂不可用，已先保存在本机，稍后会自动重试同步");
    }
  };

  const openAdd = () => {
    setEditing(null);
    setEditorOpen(true);
  };

  const handleSave = async (member: Member) => {
    const exists = members.some((item) => item.id === member.id);
    const nextMembers = exists
      ? members.map((item) => (item.id === member.id ? { ...member, updatedAt: Date.now() } : item))
      : [...members, { ...member, id: member.id || createId() }];
    setEditorOpen(false);
    setEditing(null);
    await persist(nextMembers, links);
    showToast(exists ? "档案已更新" : "已加入关系网");
  };

  const handleDelete = async (id: string) => {
    const nextMembers = members.filter((member) => member.id !== id);
    const nextLinks = links.filter((link) => link.from !== id && link.to !== id);
    if (selectedId === id) setSelectedId(null);
    await persist(nextMembers, nextLinks);
    showToast("已移除该伙伴");
  };

  const handleMove = (id: string, x: number, y: number) => {
    setMembers((current) =>
      current.map((member) => (member.id === id ? { ...member, x, y } : member)),
    );
  };

  const commitPositions = () => {
    void saveNetwork({ members, links, updatedAt: Date.now() }).then(setMode);
  };

  const handleConnect = async (from: string, to: string) => {
    if (from === to) return;
    const duplicated = links.some(
      (link) =>
        (link.from === from && link.to === to) || (link.from === to && link.to === from),
    );
    if (duplicated) {
      showToast("这两位伙伴已经有连线了");
      return;
    }
    const nextLinks = [
      ...links,
      { id: `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, from, to, label: "" },
    ];
    await persist(members, nextLinks);
    showToast("已建立连线");
  };

  const handleRemoveLink = async (linkId: string) => {
    await persist(members, links.filter((link) => link.id !== linkId));
    showToast("已断开这条连线");
  };

  const handleAutoLayout = async () => {
    if (members.length === 0) {
      showToast("先添加伙伴再排布");
      return;
    }
    const centerX = 720;
    const centerY = 430;
    const radius = Math.min(320, 130 + members.length * 26);
    const nextMembers = members.map((member, index) => {
      const angle = (Math.PI * 2 * index) / members.length - Math.PI / 2;
      return {
        ...member,
        x: Math.round(centerX + Math.cos(angle) * radius - 48),
        y: Math.round(centerY + Math.sin(angle) * radius - 48),
      };
    });
    await persist(nextMembers, links);
    showToast("已按圆形重新排布");
  };

  const filteredForList = useMemo(
    () =>
      members.filter(
        (member) =>
          matchesSearch(member, keyword) &&
          (!activeCategory || member.categories.includes(activeCategory)),
      ),
    [members, keyword, activeCategory],
  );

  const boardMembers = useMemo(() => {
    if (!activeCategory) return members;
    return members.map((member) => ({ ...member, highlight: member.categories.includes(activeCategory) }));
  }, [members, activeCategory]);

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f7fbff_0%,#f3faf7_45%,#fdfbf7_100%)] text-slate-700">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-sky-200/40 blur-3xl" />
        <div className="absolute right-0 top-40 h-80 w-80 rounded-full bg-emerald-200/35 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-amber-100/50 blur-3xl" />
      </div>

      <header className="relative z-10 mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[28px] border border-white/80 bg-white/70 px-5 py-4 shadow-[0_18px_50px_-34px_rgba(120,160,200,0.9)] backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-emerald-300 text-white shadow-lg shadow-sky-100">
              <Network className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-800">
                {siteConfig.name}
              </h1>
              <p className="text-[11px] text-slate-400">{siteConfig.tagline}</p>
            </div>
          </div>

          <nav className="flex items-center gap-1 rounded-2xl bg-slate-50/80 p-1">
            {siteConfig.nav.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key as Tab)}
                className={`rounded-xl px-3.5 py-2 text-sm transition ${
                  tab === item.key
                    ? "bg-white font-medium text-sky-600 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] sm:flex ${
                mode === "cloud"
                  ? "bg-emerald-50 text-emerald-600"
                  : "bg-amber-50 text-amber-600"
              }`}
            >
              {mode === "cloud" ? <CloudCheck className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}
              {mode === "cloud" ? "云端已同步" : "本地暂存"}
            </span>
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-sky-500 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-sky-100 transition hover:-translate-y-0.5 hover:bg-sky-600"
            >
              <Plus className="h-4 w-4" />
              添加伙伴
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
        {loading ? (
          <div className="flex h-[420px] items-center justify-center rounded-[32px] border border-white/80 bg-white/60">
            <div className="flex items-center gap-3 text-sm text-slate-400">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-sky-300 border-t-transparent" />
              正在同步关系网…
            </div>
          </div>
        ) : tab === "network" ? (
          <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
            <NetworkBoard
              members={boardMembers}
              links={links}
              selectedId={selectedId}
              linkMode={linkMode}
              onSelect={setSelectedId}
              onMove={handleMove}
              onDragEnd={commitPositions}
              onToggleLinkMode={() => setLinkMode((value) => !value)}
              onConnect={handleConnect}
              onRemoveLink={handleRemoveLink}
              onEdit={(member) => {
                setEditing(member);
                setEditorOpen(true);
              }}
              onDelete={handleDelete}
              onAdd={openAdd}
              onAutoLayout={handleAutoLayout}
              onToast={showToast}
            />
            <aside className="space-y-5">
              <CategorySummary
                members={members}
                activeCategory={activeCategory}
                onSelectCategory={(category) => {
                  setActiveCategory(category);
                  if (category) showToast(`正在筛选「${category}」`);
                }}
              />
              <div className="rounded-[28px] border border-white/70 bg-white/75 p-5 backdrop-blur-xl">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <Users className="h-4 w-4 text-emerald-400" />
                  关系网成员
                </h2>
                <ul className="mt-3 max-h-[280px] space-y-1.5 overflow-y-auto pr-1">
                  {filteredForList.map((member) => (
                    <li key={member.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setTab("network");
                          setSelectedId(member.id);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-2xl px-2 py-1.5 text-left transition hover:bg-sky-50/70"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-xs font-medium text-sky-500">
                          {member.avatar ? (
                            <img src={member.avatar} alt="" className="h-full w-full object-cover" />
                          ) : (
                            avatarText(member)
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-medium text-slate-700">
                            {member.name}
                          </span>
                          <span className="block truncate text-[10px] text-slate-400">
                            {member.games.slice(0, 2).join(" · ") || "未填写游戏"}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                  {filteredForList.length === 0 && (
                    <li className="rounded-xl bg-slate-50 px-3 py-4 text-center text-[11px] text-slate-400">
                      没有匹配的伙伴
                    </li>
                  )}
                </ul>
              </div>
            </aside>
          </div>
        ) : tab === "manage" ? (
          <ManageView
            members={filteredForList}
            total={members.length}
            keyword={keyword}
            onKeyword={setKeyword}
            onSelect={setKeyword}
            onEdit={(member) => {
              setEditing(member);
              setEditorOpen(true);
            }}
            onDelete={handleDelete}
            onAdd={openAdd}
            onToast={showToast}
          />
        ) : (
          <GuideView />
        )}
      </main>

      <footer className="relative z-10 border-t border-white/70 bg-white/50 py-6 text-center text-[11px] text-slate-400">
        {siteConfig.name} · 数据实时同步到云端数据库 · 所有改动对访问同一域名的伙伴可见
      </footer>

      {editorOpen && (
        <MemberEditor
          initial={editing}
          onClose={() => {
            setEditorOpen(false);
            setEditing(null);
          }}
          onSave={handleSave}
          onToast={showToast}
        />
      )}

      {toast && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-2xl bg-slate-800/90 px-4 py-2.5 text-xs text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}

function ManageView({
  members,
  total,
  keyword,
  onKeyword,
  onEdit,
  onDelete,
  onAdd,
  onToast,
}: {
  members: Member[];
  total: number;
  keyword: string;
  onKeyword: (value: string) => void;
  onSelect: (value: string) => void;
  onEdit: (member: Member) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
  onToast: (text: string) => void;
}) {
  const handleCopy = async (member: Member) => {
    const ok = await copyText(memberProfileText(member));
    onToast(ok ? `已复制「${member.name}」的信息` : "复制失败，请手动选择");
  };

  return (
    <section className="rounded-[32px] border border-white/70 bg-white/75 p-5 backdrop-blur-xl sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">人物档案</h2>
          <p className="mt-1 text-xs text-slate-400">
            共 {total} 位伙伴，当前显示 {members.length} 位
          </p>
        </div>
        <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={keyword}
              onChange={(event) => onKeyword(event.target.value)}
              placeholder="按名称、游戏、性格搜索"
              className="h-11 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm outline-none transition focus:border-sky-300 focus:ring-4 focus:ring-sky-100"
            />
          </div>
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex h-11 items-center gap-1.5 rounded-2xl bg-sky-500 px-4 text-sm font-medium text-white transition hover:bg-sky-600"
          >
            <Plus className="h-4 w-4" />
            添加伙伴
          </button>
        </div>
      </div>

      {members.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-sky-200 bg-white/70 px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-600">还没有档案</p>
          <p className="mt-1 text-xs text-slate-400">添加第一位伙伴，关系网就活起来了</p>
        </div>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {members.map((member) => (
            <article
              key={member.id}
              className="group rounded-3xl border border-slate-100 bg-white p-4 transition hover:-translate-y-0.5 hover:border-sky-100 hover:shadow-lg hover:shadow-sky-50"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-sky-50 bg-slate-50 text-sm font-semibold text-sky-500">
                  {member.avatar ? (
                    <img src={member.avatar} alt={`${member.name}的头像`} className="h-full w-full object-cover" />
                  ) : (
                    avatarText(member)
                  )}
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-slate-800">{member.name}</h3>
                  <p className="truncate text-[11px] text-slate-400">
                    {member.personality || "性格未填写"}
                  </p>
                </div>
              </div>

              <dl className="mt-3 space-y-2 text-[11px]">
                <Row label="游戏" value={member.games.join("、") || "未填写"} />
                <Row label="时间" value={member.freeTime.join("、") || "未填写"} />
                <Row label="分类" value={member.categories.join("、") || "未填写"} />
              </dl>

              <div className="mt-3 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onEdit(member)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-slate-50 py-2 text-[11px] text-slate-600 transition hover:bg-sky-50 hover:text-sky-600"
                >
                  <Pencil className="h-3 w-3" />
                  编辑
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(member)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-slate-50 py-2 text-[11px] text-slate-600 transition hover:bg-sky-50 hover:text-sky-600"
                >
                  <Copy className="h-3 w-3" />
                  复制
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`确定要删除「${member.name}」吗？`)) onDelete(member.id);
                  }}
                  className="rounded-xl bg-slate-50 p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500"
                  aria-label={`删除${member.name}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2">
      <dt className="shrink-0 rounded-md bg-slate-50 px-1.5 py-0.5 text-slate-400">{label}</dt>
      <dd className="min-w-0 truncate text-slate-600">{value}</dd>
    </div>
  );
}

function GuideView() {
  return (
    <section className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
      <div className="rounded-[32px] border border-white/70 bg-white/75 p-6 backdrop-blur-xl sm:p-8">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-800">
          <BookOpen className="h-5 w-5 text-sky-400" />
          使用说明
        </h2>
        <ol className="mt-5 space-y-4">
          {guideSteps.map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-50 text-xs font-semibold text-sky-500">
                {index + 1}
              </span>
              <div>
                <p className="text-sm font-medium text-slate-700">{step.title}</p>
                <p className="mt-1 text-xs leading-6 text-slate-500">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="space-y-5">
        <div className="rounded-[32px] border border-white/70 bg-white/75 p-6 backdrop-blur-xl">
          <h3 className="text-sm font-semibold text-slate-700">分类是怎么算的</h3>
          <ul className="mt-3 space-y-2 text-xs leading-6 text-slate-500">
            <li>· 填写了任意游戏 → 自动加入「开黑核心」</li>
            <li>· 空余时间包含周末 → 自动加入「周末常驻」</li>
            <li>· 性格为气氛组 / 陪玩型 / 冲锋型 → 自动加入「气氛担当」</li>
            <li>· 性格为指挥型 / 技术流 → 自动加入「技术指导」</li>
            <li>· 空余时间选择随缘在线 → 自动加入「偶尔路过」</li>
            <li>· 修改或清空信息时，分类会随之自动减少</li>
          </ul>
        </div>
        <div className="rounded-[32px] border border-white/70 bg-white/75 p-6 backdrop-blur-xl">
          <h3 className="text-sm font-semibold text-slate-700">关于云端同步</h3>
          <p className="mt-2 text-xs leading-6 text-slate-500">
            所有档案与连线都会保存到服务器上的云端数据库，访问同一域名的伙伴看到的是同一份关系网。
            当网络临时不可用时，页面会先保存在本机并在状态栏提示，恢复后再次保存即可同步。
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {siteConfig.promptChips.map((chip) => (
              <span key={chip} className="rounded-full bg-sky-50 px-2.5 py-1 text-[11px] text-sky-600">
                {chip}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
