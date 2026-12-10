/**
 * 文件：src/components/admin/AppearanceEditor.tsx
 * 描述：前台外观可视化编辑器。把原本要求管理员手改 22 行 JSON 的方式，
 *       改为分组表单：顶部公告、强调色、主导航、首页按钮、快捷入口、首页区块、
 *       索引页页头、页脚分组全部可增删/排序/显隐/改名，另有「JSON 高级编辑」模式兜底。
 *       组件只维护本地 draft，最终把整份结构序列化进隐藏字段 appearanceJson，
 *       复用既有 updateAppearanceAction 与 validateAppearance 校验——后端契约一字未动。
 * 作者：张磊
 * 创建日期：2026-12-02
 * 修改记录：
 * - 2026-12-02: V12 指标条三项标签纳入可视化编辑，与区块显隐同组，保存仍走 appearanceJson。
 * - 2026-12-02: V13 指标键改 practices（兼容旧 cases）；补未保存改动提示、离开确认与一键还原。
 * - 2026-12-03: V14 工具栏吸顶并补同表单提交按钮——141 项长表单滚到任意位置都能保存，
 *               与站点配置卡片的吸顶保存条口径一致；draft/校验/隐藏字段契约未动。
 * - 2026-12-10: 品牌区可配置——可视化表单新增「品牌区」组（logo 图片上传回填 + 主名/副标题），
 *               复用 /api/media/sign 与 /api/media/complete 直传登记，不新增文件；
 *               上传结果写进 draft.brand，随 appearanceJson 隐藏字段一起保存，后端契约未动。
 */
"use client";

import { useEffect, useId, useRef, useState } from "react";
import { validateAppearance } from "@/lib/site-config-data";
import type {
  AppearanceData,
  FooterGroup,
  HeroAction,
  PageIntro,
  SectionToggle,
} from "@/lib/site-config-data";

type LinkLike = {
  label: string;
  href: string;
  visible: boolean;
  primary?: boolean;
  note?: string;
};

function patchAt<T>(list: T[], index: number, patch: Partial<T>): T[] {
  return list.map((item, i) => (i === index ? { ...item, ...patch } : item));
}

function moveAt<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function dropAt<T>(list: T[], index: number): T[] {
  return list.filter((_, i) => i !== index);
}

/** 通用链接行列表：导航 / 首页按钮 / 快捷入口 / 页脚链接共用一套编辑交互 */
function LinkListEditor({
  legend,
  items,
  variant,
  onChange,
}: {
  legend: string;
  items: LinkLike[];
  variant: "nav" | "hero" | "quick" | "footer";
  onChange: (next: LinkLike[]) => void;
}) {
  const uid = useId();
  const showPrimary = variant === "hero";
  const showNote = variant === "quick";
  const blank: LinkLike =
    variant === "hero"
      ? { label: "新按钮", href: "/", visible: true, primary: false }
      : variant === "quick"
        ? { label: "新入口", note: "", href: "/", visible: true }
        : { label: "新链接", href: "/", visible: true };

  return (
    <fieldset className="ae-group">
      <legend className="ae-legend">
        {legend}
        <span className="ae-legend-count">{items.length} 项</span>
      </legend>
      {items.length === 0 ? (
        <p className="ae-hint">当前为空；保存时会自动回落到默认配置。</p>
      ) : (
        <div className="ae-list">
          {items.map((item, i) => (
            <div className="ae-row" key={`${uid}-${i}`}>
              <label className="ae-cell">
                <span>名称</span>
                <input
                  className="ui-input"
                  value={item.label}
                  maxLength={24}
                  aria-label={`${legend}第 ${i + 1} 项名称`}
                  onChange={(e) => onChange(patchAt(items, i, { label: e.target.value }))}
                />
              </label>
              {showNote && (
                <label className="ae-cell">
                  <span>说明</span>
                  <input
                    className="ui-input"
                    value={item.note ?? ""}
                    maxLength={60}
                    aria-label={`${legend}第 ${i + 1} 项说明`}
                    onChange={(e) => onChange(patchAt(items, i, { note: e.target.value }))}
                  />
                </label>
              )}
              <label className="ae-cell ae-cell--href">
                <span>站内路径</span>
                <input
                  className="ui-input font-mono"
                  value={item.href}
                  maxLength={120}
                  aria-label={`${legend}第 ${i + 1} 项路径`}
                  onChange={(e) => onChange(patchAt(items, i, { href: e.target.value }))}
                />
              </label>
              <label className="ae-check">
                <input
                  type="checkbox"
                  checked={item.visible}
                  aria-label={`${legend}第 ${i + 1} 项显示`}
                  onChange={(e) => onChange(patchAt(items, i, { visible: e.target.checked }))}
                />
                <span>显示</span>
              </label>
              {showPrimary && (
                <label className="ae-check">
                  <input
                    type="checkbox"
                    checked={Boolean(item.primary)}
                    aria-label={`${legend}第 ${i + 1} 项主按钮`}
                    onChange={(e) => onChange(patchAt(items, i, { primary: e.target.checked }))}
                  />
                  <span>主按钮</span>
                </label>
              )}
              <div className="ae-ops">
                <button
                  type="button"
                  className="ae-op"
                  aria-label="上移"
                  title="上移"
                  disabled={i === 0}
                  onClick={() => onChange(moveAt(items, i, -1))}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="ae-op"
                  aria-label="下移"
                  title="下移"
                  disabled={i === items.length - 1}
                  onClick={() => onChange(moveAt(items, i, 1))}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="ae-op ae-op--danger"
                  aria-label="删除"
                  title="删除"
                  onClick={() => onChange(dropAt(items, i))}
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <button
        type="button"
        className="ui-btn ui-btn--quiet ae-add"
        onClick={() => onChange([...items, { ...blank }])}
      >
        ＋ 添加一项
      </button>
    </fieldset>
  );
}

/** 品牌 logo 上传：复用媒体签名直传登记三段式，成功后把 URL 回填给 draft.brand.logoUrl */
function BrandLogoUpload({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "busy" | "done" | "failed">("idle");
  const [message, setMessage] = useState("");

  async function handleFile(file: File) {
    setStatus("busy");
    setMessage("申请签名中…");
    const signRes = await fetch("/api/media/sign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: file.name, declaredSize: file.size }),
    });
    const sign = (await signRes.json().catch(() => null)) as
      | { ok: boolean; data?: { ossKey: string; uploadUrl: string }; error?: { message?: string } }
      | null;
    if (!signRes.ok || !sign?.ok || !sign.data) {
      setStatus("failed");
      setMessage(sign?.error?.message ?? "签名失败，请重试。");
      return;
    }

    setMessage("直传中…");
    const putRes = await fetch(sign.data.uploadUrl, {
      method: "PUT",
      body: file,
      headers: { "Content-Type": file.type || "application/octet-stream" },
    });
    if (!putRes.ok) {
      setStatus("failed");
      setMessage(putRes.status === 403 ? "签名已过期，请重新选择图片。" : "直传失败，请检查网络后重试。");
      return;
    }

    setMessage("登记中…");
    const doneRes = await fetch("/api/media/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ossKey: sign.data.ossKey, originalName: file.name }),
    });
    const done = (await doneRes.json().catch(() => null)) as
      | { ok: boolean; data?: { ossUrl: string }; error?: { message?: string } }
      | null;
    if (!doneRes.ok || !done?.ok || !done.data?.ossUrl) {
      setStatus("failed");
      setMessage(done?.error?.message ?? "登记失败，请重试。");
      return;
    }

    onChange(done.data.ossUrl);
    setStatus("done");
    setMessage("已上传，保存外观配置后在前台生效。");
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.gif,.webp"
        tabIndex={-1}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = "";
        }}
      />
      {value ? (
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="当前品牌 logo 预览" className="h-10 w-10 border border-hairline object-contain" />
          <button
            type="button"
            className="ui-btn ui-btn--quiet"
            onClick={() => { onChange(""); setStatus("idle"); setMessage(""); }}
          >
            移除图片
          </button>
        </div>
      ) : null}
      <button
        type="button"
        className="ui-btn ui-btn--quiet"
        onClick={() => inputRef.current?.click()}
      >
        {value ? "更换图片" : "选择图片上传"}
      </button>
      <span className="ae-hint">图片白名单 jpg/png/gif/webp，选择后自动上传；留空则前台回落首字母字标。</span>
      <div aria-live="polite">
        {status !== "idle" && (
          <p role={status === "failed" ? "alert" : undefined} className="ae-hint">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}

const SECTION_FIELDS = [
  { key: "latest", label: "最近更新" },
  { key: "services", label: "服务" },
  { key: "faq", label: "常见问题" },
  { key: "lead", label: "联系我们" },
] as const;

const INTRO_FIELDS = [
  { key: "projects", label: "作品档案" },
  { key: "services", label: "服务" },
  { key: "faq", label: "常见问题" },
  { key: "about", label: "关于" },
  { key: "lead", label: "联系我们" },
] as const;

export function AppearanceEditor({ initial }: { initial: AppearanceData }) {
  const [draft, setDraft] = useState<AppearanceData>(() => structuredClone(initial));
  const [mode, setMode] = useState<"visual" | "json">("visual");
  const [jsonText, setJsonText] = useState(() => JSON.stringify(initial, null, 2));
  const [jsonError, setJsonError] = useState("");
  const uid = useId();
  const savedDraftJson = JSON.stringify(initial);
  const savedJsonText = JSON.stringify(initial, null, 2);
  const dirty = mode === "visual" ? JSON.stringify(draft) !== savedDraftJson : jsonText !== savedJsonText;

  // 外观配置改动较多，误点离开会丢整份草稿；仅在确有未保存改动时拦截浏览器关闭/刷新。
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function resetDraft() {
    const fresh = structuredClone(initial);
    setDraft(fresh);
    setJsonText(JSON.stringify(fresh, null, 2));
    setJsonError("");
  }

  function setSection(key: (typeof SECTION_FIELDS)[number]["key"], next: SectionToggle) {
    setDraft((prev) => ({ ...prev, sections: { ...prev.sections, [key]: next } }));
  }

  function setIntro(key: (typeof INTRO_FIELDS)[number]["key"], next: PageIntro) {
    setDraft((prev) => ({ ...prev, pageIntros: { ...prev.pageIntros, [key]: next } }));
  }

  function setGroup(index: number, next: FooterGroup) {
    setDraft((prev) => ({
      ...prev,
      footer: prev.footer.map((group, i) => (i === index ? next : group)),
    }));
  }

  function toggleMode() {
    if (mode === "visual") {
      setJsonText(JSON.stringify(draft, null, 2));
      setJsonError("");
      setMode("json");
      return;
    }
    try {
      const parsed = JSON.parse(jsonText) as AppearanceData;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("not an object");
      }
      // 用与后端同一套校验收敛，补齐 brand 等新增字段，避免可视化编辑读到 undefined
      setDraft(validateAppearance(parsed));
      setJsonError("");
      setMode("visual");
    } catch {
      setJsonError("JSON 格式不正确，请先修正后再切换回可视化编辑。");
    }
  }

  return (
    <div className="ae-root">
      <div className="ae-toolbar">
        <div>
          <p className="ae-mode-title">
            {mode === "visual" ? "可视化编辑" : "JSON 高级编辑"}
          </p>
          <p className="ae-hint">
            {mode === "visual"
              ? "按分组修改，保存后立即生效；路径只收以 / 开头的站内地址。"
              : "适合增删自定义项；保存前会自动校验合法性。"}
          </p>
        </div>
        <div className="ae-toolbar-actions">
          {dirty && <span className="ae-dirty" role="status">有未保存改动</span>}
          <button type="submit" className="ui-btn ui-btn--primary">保存外观配置</button>
          <button type="button" className="ui-btn ui-btn--quiet"
            onClick={resetDraft} disabled={!dirty}>恢复上次保存</button>
          <button type="button" className="ui-btn ui-btn--quiet" onClick={toggleMode}>
            {mode === "visual" ? "切换到 JSON 编辑" : "返回可视化编辑"}
          </button>
        </div>
      </div>

      {mode === "visual" ? (
        <div className="ae-body">
          <fieldset className="ae-group">
            <legend className="ae-legend">品牌区</legend>
            <p className="ae-hint mb-2">导航栏左侧的品牌展示：可上传 logo 图片，并自定义两行名称；保存后立即生效。</p>
            <BrandLogoUpload
              value={draft.brand.logoUrl}
              onChange={(logoUrl) => setDraft((prev) => ({ ...prev, brand: { ...prev.brand, logoUrl } }))}
            />
            <div className="ae-row">
              <label className="ae-cell ae-cell--grow">
                <span>品牌主名称</span>
                <input
                  className="ui-input"
                  value={draft.brand.name}
                  maxLength={24}
                  aria-label="品牌主名称"
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, brand: { ...prev.brand, name: e.target.value } }))
                  }
                />
              </label>
              <label className="ae-cell ae-cell--grow">
                <span>品牌副标题</span>
                <input
                  className="ui-input"
                  value={draft.brand.subtitle}
                  maxLength={24}
                  aria-label="品牌副标题"
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, brand: { ...prev.brand, subtitle: e.target.value } }))
                  }
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="ae-group">
            <legend className="ae-legend">基础设置</legend>
            <div className="ae-row">
              <label className="ae-cell ae-cell--grow">
                <span>顶部公告（留空不显示）</span>
                <input
                  className="ui-input"
                  value={draft.announcement}
                  maxLength={160}
                  aria-label="顶部公告"
                  onChange={(e) => setDraft((prev) => ({ ...prev, announcement: e.target.value }))}
                />
              </label>
              <label className="ae-cell ae-cell--color">
                <span>强调色</span>
                <span className="ae-color-wrap">
                  <input
                    type="color"
                    value={draft.accentColor}
                    aria-label="强调色选择器"
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, accentColor: e.target.value }))
                    }
                  />
                  <input
                    className="ui-input font-mono"
                    value={draft.accentColor}
                    maxLength={7}
                    aria-label="强调色十六进制值"
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, accentColor: e.target.value }))
                    }
                  />
                </span>
              </label>
            </div>
          </fieldset>

          <LinkListEditor
            legend="顶部导航"
            variant="nav"
            items={draft.nav}
            onChange={(next) => setDraft((prev) => ({ ...prev, nav: next }))}
          />
          <LinkListEditor
            legend="首页按钮"
            variant="hero"
            items={draft.heroActions}
            onChange={(next) =>
              setDraft((prev) => ({ ...prev, heroActions: next as HeroAction[] }))
            }
          />
          <LinkListEditor
            legend="首页快捷入口"
            variant="quick"
            items={draft.quickIndex}
            onChange={(next) =>
              setDraft((prev) => ({
                ...prev,
                quickIndex: next as AppearanceData["quickIndex"],
              }))
            }
          />

          <fieldset className="ae-group">
            <legend className="ae-legend">
              首页区块
              <span className="ae-legend-count">显隐与标题</span>
            </legend>
            {SECTION_FIELDS.map(({ key, label }) => (
              <div className="ae-row" key={key}>
                <label className="ae-check ae-check--fixed">
                  <input
                    type="checkbox"
                    checked={draft.sections[key].visible}
                    aria-label={`显示${label}区块`}
                    onChange={(e) =>
                      setSection(key, { ...draft.sections[key], visible: e.target.checked })
                    }
                  />
                  <span>显示</span>
                </label>
                <label className="ae-cell ae-cell--grow">
                  <span>{label} · 区块标题</span>
                  <input
                    className="ui-input"
                    value={draft.sections[key].title}
                    maxLength={40}
                    aria-label={`${label}区块标题`}
                    onChange={(e) =>
                      setSection(key, { ...draft.sections[key], title: e.target.value })
                    }
                  />
                </label>
              </div>
            ))}
            <div className="ae-row">
              <label className="ae-check ae-check--fixed">
                <input
                  type="checkbox"
                  checked={draft.sections.metrics.visible}
                  aria-label="显示数据指标条"
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      sections: { ...prev.sections, metrics: { visible: e.target.checked } },
                    }))
                  }
                />
                <span>显示</span>
              </label>
              <span className="ae-hint">数据指标条（数值取真实数据，标签可改）</span>
            </div>
            {draft.sections.metrics.visible && (
              <div className="ae-row">
                {(
                  [
                    ["practices", "实践数标签"],
                    ["projects", "项目数标签"],
                    ["topics", "主题数标签"],
                  ] as const
                ).map(([key, label]) => (
                  <label className="ae-cell" key={key}>
                    <span>{label}</span>
                    <input
                      className="ui-input"
                      value={draft.metricLabels[key]}
                      maxLength={12}
                      aria-label={label}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          metricLabels: { ...prev.metricLabels, [key]: e.target.value },
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          <fieldset className="ae-group">
            <legend className="ae-legend">
              索引页页头
              <span className="ae-legend-count">eyebrow / 标题 / 描述</span>
            </legend>
            {INTRO_FIELDS.map(({ key, label }) => (
              <details className="ae-intro" key={key}>
                <summary>
                  {label}
                  <span className="ae-intro-preview">{draft.pageIntros[key].title}</span>
                </summary>
                <div className="ae-intro-body">
                  <label className="ae-cell">
                    <span>眉标（英文小字）</span>
                    <input
                      className="ui-input font-mono"
                      value={draft.pageIntros[key].eyebrow}
                      maxLength={40}
                      aria-label={`${label}眉标`}
                      onChange={(e) =>
                        setIntro(key, {
                          ...draft.pageIntros[key],
                          eyebrow: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="ae-cell">
                    <span>标题</span>
                    <input
                      className="ui-input"
                      value={draft.pageIntros[key].title}
                      maxLength={40}
                      aria-label={`${label}标题`}
                      onChange={(e) =>
                        setIntro(key, { ...draft.pageIntros[key], title: e.target.value })
                      }
                    />
                  </label>
                  <label className="ae-cell">
                    <span>描述</span>
                    <textarea
                      className="ui-input"
                      rows={2}
                      value={draft.pageIntros[key].lede}
                      maxLength={300}
                      aria-label={`${label}描述`}
                      onChange={(e) =>
                        setIntro(key, { ...draft.pageIntros[key], lede: e.target.value })
                      }
                    />
                  </label>
                </div>
              </details>
            ))}
          </fieldset>

          <fieldset className="ae-group">
            <legend className="ae-legend">
              页脚分组
              <span className="ae-legend-count">{draft.footer.length} 组</span>
            </legend>
            {draft.footer.map((group, index) => (
              <div className="ae-footer-group" key={`${uid}-footer-${index}`}>
                <div className="ae-row">
                  <label className="ae-cell ae-cell--grow">
                    <span>分组标题</span>
                    <input
                      className="ui-input"
                      value={group.title}
                      maxLength={40}
                      aria-label={`页脚第 ${index + 1} 组标题`}
                      onChange={(e) => setGroup(index, { ...group, title: e.target.value })}
                    />
                  </label>
                  <button
                    type="button"
                    className="ui-btn ui-btn--quiet"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        footer: dropAt(prev.footer, index),
                      }))
                    }
                  >
                    删除本组
                  </button>
                </div>
                <LinkListEditor
                  legend={`${group.title || "未命名"} · 链接`}
                  variant="footer"
                  items={group.links}
                  onChange={(next) =>
                    setGroup(index, { ...group, links: next })
                  }
                />
              </div>
            ))}
            <button
              type="button"
              className="ui-btn ui-btn--quiet ae-add"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  footer: [...prev.footer, { title: "新分组", links: [] }],
                }))
              }
            >
              ＋ 添加分组
            </button>
          </fieldset>

          <input
            type="hidden"
            name="appearanceJson"
            value={JSON.stringify(draft)}
          />
        </div>
      ) : (
        <div className="ae-body">
          {jsonError && (
            <p role="alert" className="ui-alert mb-3">
              {jsonError}
            </p>
          )}
          <label htmlFor="appearance-json" className="ui-field-label">
            外观配置（JSON）
          </label>
          <textarea
            id="appearance-json"
            name="appearanceJson"
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            rows={22}
            spellCheck={false}
            className="ui-input mt-2 font-mono text-xs leading-relaxed"
          />
          <p className="ae-hint mt-2">
            字段：brand / nav / heroActions / quickIndex / sections / metricLabels / pageIntros / footer / accentColor / announcement。
            非法链接（外链 / javascript:）会被自动过滤，留空的列表会回落到默认配置。
          </p>
        </div>
      )}
    </div>
  );
}
