import { useEffect, useRef, useState } from "react";
import { Check, ImagePlus, Save, Trash2, X } from "lucide-react";
import {
  categoryPalette,
  gameOptions,
  personalityOptions,
  timeOptions,
} from "../data/site";
import {
  compressAvatar,
  createMember,
  deriveCategories,
  readImageAsDataUrl,
  toggleValue,
  type Member,
} from "../lib/members";

type Props = {
  initial: Member | null;
  onClose: () => void;
  onSave: (member: Member) => void;
  onToast: (text: string) => void;
};

export function MemberEditor({ initial, onClose, onSave, onToast }: Props) {
  const [draft, setDraft] = useState<Member>(() => initial ?? createMember({ name: "" }));
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(initial ?? createMember({ name: "" }));
  }, [initial]);

  const autoCategories = deriveCategories(draft);

  const update = (patch: Partial<Member>) => {
    setDraft((current) => {
      const next = { ...current, ...patch };
      return { ...next, categories: deriveCategories(next) };
    });
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const raw = await readImageAsDataUrl(file);
      const compressed = await compressAvatar(raw);
      update({ avatar: compressed });
      onToast("头像已更新");
    } catch (error) {
      onToast(error instanceof Error ? error.message : "头像上传失败");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const submit = () => {
    const name = draft.name.trim();
    if (!name) {
      onToast("请先填写名称");
      return;
    }
    onSave({
      ...draft,
      name,
      categories: deriveCategories(draft),
      updatedAt: Date.now(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/25 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-white bg-white p-6 shadow-2xl sm:rounded-3xl"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">
              {initial ? "编辑伙伴档案" : "添加新的伙伴"}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              分类会依据游戏、时间与性格自动增减，无需手动维护。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="关闭编辑"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid gap-5">
          <div className="flex flex-wrap items-center gap-4 rounded-3xl bg-gradient-to-br from-sky-50 to-emerald-50 p-4">
            <div className="relative">
              <span className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-[3px] border-white bg-white shadow-md">
                {draft.avatar ? (
                  <img src={draft.avatar} alt="头像预览" className="h-full w-full object-cover" />
                ) : (
                  <ImagePlus className="h-6 w-6 text-sky-300" />
                )}
              </span>
              {draft.avatar && (
                <button
                  type="button"
                  onClick={() => update({ avatar: "" })}
                  className="absolute -right-1 -top-1 rounded-full bg-white p-1 text-slate-400 shadow transition hover:text-rose-500"
                  aria-label="移除头像"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
            <div className="flex-1">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2 text-sm font-medium text-sky-600 shadow-sm transition hover:shadow-md"
              >
                <ImagePlus className="h-4 w-4" />
                {uploading ? "处理中…" : "上传头像"}
              </button>
              <p className="mt-2 text-[11px] leading-5 text-slate-400">
                支持 10MB 以内的图片，会自动压缩成 512px 方图，方便云端同步。
              </p>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => handleFile(event.target.files?.[0])}
              />
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-500">名称</span>
            <input
              value={draft.name}
              onChange={(event) => update({ name: event.target.value })}
              placeholder="例如：老王"
              className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-slate-50/60 px-4 text-sm text-slate-700 outline-none transition focus:border-sky-300 focus:bg-white focus:ring-4 focus:ring-sky-100"
            />
          </label>

          <ChipGroup
            label="主要游玩游戏"
            options={gameOptions}
            selected={draft.games}
            onToggle={(value) => update({ games: toggleValue(draft.games, value) })}
          />

          <ChipGroup
            label="日常空余时间"
            options={timeOptions}
            selected={draft.freeTime}
            onToggle={(value) => update({ freeTime: toggleValue(draft.freeTime, value) })}
          />

          <div>
            <span className="text-xs font-medium text-slate-500">性格</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {personalityOptions.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => update({ personality: draft.personality === option ? "" : option })}
                  className={`rounded-full border px-3 py-1.5 text-xs transition ${
                    draft.personality === option
                      ? "border-violet-300 bg-violet-50 text-violet-600"
                      : "border-slate-200 bg-white text-slate-500 hover:border-violet-200 hover:text-violet-500"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">自动分类</span>
              <span className="text-[11px] text-slate-400">{autoCategories.length} 个</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {autoCategories.length > 0 ? (
                autoCategories.map((category) => {
                  const color =
                    categoryPalette.find((item) => item.name === category)?.color ?? "#7bd8b8";
                  return (
                    <span
                      key={category}
                      className="rounded-full px-2.5 py-1 text-xs font-medium"
                      style={{ backgroundColor: `${color}22`, color }}
                    >
                      {category}
                    </span>
                  );
                })
              ) : (
                <span className="text-xs text-slate-400">填写游戏、时间或性格后自动生成</span>
              )}
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-500">备注（可选）</span>
            <textarea
              value={draft.note}
              onChange={(event) => update({ note: event.target.value })}
              rows={3}
              placeholder="例如：周六晚上固定开黑，喜欢打突击位"
              className="mt-1.5 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50/60 p-4 text-sm text-slate-700 outline-none transition focus:border-sky-300 focus:bg-white focus:ring-4 focus:ring-sky-100"
            />
          </label>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={submit}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-sky-500 px-5 py-3 text-sm font-medium text-white shadow-lg shadow-sky-100 transition hover:bg-sky-600"
          >
            <Save className="h-4 w-4" />
            {initial ? "保存修改" : "加入关系网"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 px-5 py-3 text-sm text-slate-600 transition hover:bg-slate-50"
          >
            <X className="h-4 w-4" />
            取消
          </button>
        </div>

        <p className="mt-3 flex items-center justify-center gap-1 text-[11px] text-slate-400">
          <Check className="h-3 w-3" />
          保存后关系网与其他人看到的版本会同步更新
        </p>
      </div>
    </div>
  );
}

function ChipGroup({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div>
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onToggle(option)}
            className={`rounded-full border px-3 py-1.5 text-xs transition ${
              selected.includes(option)
                ? "border-sky-300 bg-sky-50 text-sky-600"
                : "border-slate-200 bg-white text-slate-500 hover:border-sky-200 hover:text-sky-500"
            }`}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}
