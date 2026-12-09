/**
 * 文件：src/app/admin/settings/page.tsx
 * 描述：后台设置中心：站点标识、首屏文案、联系合规、个人资料、GitHub 链接全部可编辑；
 *       保留登录账号显示名与 GitHub 集成只读状态。
 * 作者：张磊
 * 创建日期：2026-11-16
 * 修改记录：
 * - 2026-11-16: 初始创建（评审 P5-1）。当时裁定“站点标识不改由后台”，只读展示环境变量来源
 * - 2026-11-26: FORM-RISK-10：设置页消费 error/field，显示名字段错误可访问呈现
 * - 2026-12-01: 按负责人授权突破原裁定——站点标识/Hero/个人资料/GitHub 链接全部改 DB 驱动、后台可编辑；
 *               前台 metadata、首页、关于页、页脚从同一份配置读取。保留显示名表单与集成状态区
 * - 2026-12-01: 授权重构前后台视觉/菜单/排版/操作——配置表单改双栏工作台：左侧分区面板 + 吸顶保存条，
 *               右侧快速跳转与集成状态；字段 id、错误提示、aria 契约与写入动作一字未动。
 * - 2026-12-02: V7 前台全可控——本页新增「外观与导航」独立表单：导航/首页区块/快捷索引/页脚/
 *               页头文案/主题色/公告以 JSON 编辑，解析收敛走 site-config-data.ts 纯函数。
 *               右侧快速跳转去掉 01/02 序号；原有站点文案表单与字段契约未动。
 * - 2026-12-02: V8 交互升级——外观配置由「手改 22 行 JSON」换成可视化编辑器
 *               (AppearanceEditor)：分组表单可增删/排序/显隐/改名/配色，JSON 作为高级模式保留；
 *               仍提交同一 appearanceJson 字段，action 与校验契约一字未动。
 * - 2026-12-08: V21 视觉一致性——页头接入 AdminPageHeader，双表单与保存动作未动。
 * - 2026-12-08: T11 拒绝事件写审计——权限拒绝分支在 redirect 前写一条 permission.denied；判据与跳转未动。
 * - 2026-12-09: T07——挂载 FieldErrorFocus 并传可序列化的 idPrefix/fieldIdMap（动作回传裸字段名，
 *               元素 id 为 display-name / cfg-<field> 两种形态；函数 prop 不能跨 RSC 边界，
 *               2026-12-09 补测发现整页渲染崩溃后改为数据 prop）；表单与动作未动。
 */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireAdminSession } from "@/auth";
import { AppearanceEditor } from "@/components/admin/AppearanceEditor";
import { FieldErrorFocus } from "@/components/admin/FieldErrorFocus";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import {
  updateAppearanceAction,
  updateDisplayNameAction,
  updateSiteConfigAction,
} from "@/app/admin/settings-actions";
import { db } from "@/lib/db";
import { pickParam } from "@/lib/forms";
import { hasPermission } from "@/lib/permissions";
import { recordPermissionDenial } from "@/lib/permission-audit";
import { getSiteConfig } from "@/lib/site-config";
import {
  FIELD_LABELS,
  type SiteConfigField,
} from "@/lib/site-config-data";

export const metadata: Metadata = {
  title: "设置",
  robots: { index: false, follow: false },
};

export const instant = false;

type SettingsPageProps = {
  searchParams: Promise<{
    error?: string | string[];
    field?: string | string[];
    saved?: string | string[];
  }>;

};

type FieldProps = {
  name: SiteConfigField;
  value: string;
  hint?: string;
  error?: string;
  multiline?: boolean;
  maxLength: number;
};

/** 配置字段统一渲染：同一套输入层、可访问错误提示、字数上限提示 */
function ConfigField({
  name,
  value,
  hint,
  error,
  multiline,
  maxLength,
}: FieldProps) {
  const id = `cfg-${name}`;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className="ui-field">
      <label htmlFor={id} className="ui-field-label">
        {FIELD_LABELS[name]}
      </label>
      {multiline ? (
        <textarea
          id={id}
          name={name}
          defaultValue={value}
          rows={3}
          maxLength={maxLength}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          className="ui-input"
        />
      ) : (
        <input
          id={id}
          name={name}
          defaultValue={value}
          maxLength={maxLength}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          className="ui-input"
        />
      )}
      {error ? (
        <p id={errorId} role="alert" className="ui-alert mt-1">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="font-sans text-xs leading-relaxed text-ink-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const JUMP_LINKS = [
  { href: "#appearance", label: "外观与导航" },
  { href: "#settings-brand", label: "站点标识" },
  { href: "#settings-hero", label: "首屏文案" },
  { href: "#settings-contact", label: "联系与合规" },
  { href: "#settings-profile", label: "个人资料" },
  { href: "#settings-social", label: "GitHub 与社交" },
] as const;

export default async function AdminSettingsPage({
  searchParams,
}: SettingsPageProps) {
  const params = await searchParams;
  const errorCode = pickParam(params.error);
  const errorField = pickParam(params.field);
  const saved = pickParam(params.saved);
  const appearanceJsonError = errorCode === "APPEARANCE_JSON";
  await connection();
  const session = await requireAdminSession();

  if (!session) {
    redirect("/login?callbackUrl=%2Fadmin%2Fsettings");
  }
  if (!hasPermission(session.role, "settings:write")) {
    await recordPermissionDenial(session, "settings:write", "page", "/admin/settings");
    redirect("/admin?denied=1");
  }

  const [user, config] = await Promise.all([
    db.user.findUnique({
      where: { id: session.userId },
      select: {
        name: true,
        handle: true,
        email: true,
        githubId: true,
        githubAccessToken: true,
      },
    }),
    getSiteConfig(),
  ]);

  const siteError = (field: SiteConfigField) =>
    errorCode === "VAL_001" && errorField === field
      ? `请检查${FIELD_LABELS[field]}（不能为空、不能超长、格式需正确）。`
      : undefined;
  const invalidName = errorCode === "VAL_001" && errorField === "name";
  // 站点配置有字段错误时，五个分区默认展开，避免错误提示被折叠藏起来
  const hasSiteError = errorCode === "VAL_001";

  const integrations = [
    {
      label: "GitHub 账号",
      ok: Boolean(user?.githubId),
      note: user?.githubId
        ? `已绑定（handle：${user.handle}）`
        : "未绑定",
    },
    {
      label: "仓库同步令牌",
      ok: Boolean(user?.githubAccessToken),
      note: user?.githubAccessToken
        ? "已加密保存（不显示值）；如需刷新，重新登录一次即可"
        : "未保存；重新登录一次即可获取",
    },
  ];

  return (
    <>
      <AdminPageHeader
        domain="SETTINGS · 系统" title="站点设置"
        description="这里的每一项都会同步到前台；保存后立即生效。"
        actions={<Link href="/" className="ui-btn ui-btn--quiet">查看前台 ↗</Link>}
      />

      {saved === "site" && (
        <p role="status" className="ui-alert mt-6">
          站点配置已保存，前台页面、标题与分享信息已同步更新。
        </p>
      )}
      {saved === "appearance" && (
        <p role="status" className="ui-alert mt-6">
          外观配置已保存，导航、首页区块、页脚与主题色已在前台生效。
        </p>
      )}
      <FieldErrorFocus
        idPrefix="cfg-"
        fieldIdMap={{ name: "display-name" }}
      />

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0">
          {/* V7 前台外观配置：导航 / 首页区块 / 页脚 / 页头 / 主题色 / 公告 */}
          <section id="appearance" className="ui-panel mb-6 scroll-mt-6 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="ui-kicker">APPEARANCE · 前台外观</p>
                <h2 className="admin-section-title mt-2">外观与导航</h2>
                <p className="mt-3 max-w-[68ch] font-sans text-xs leading-relaxed text-ink-soft">
                  这里控制前台全部菜单与版块：顶部导航、首页按钮与快捷入口、首页区块显隐与标题、
                  各索引页页头、页脚链接、强调色与顶部公告。保存后立即在前台生效。
                  非法链接（外链 / javascript:）会被自动过滤，区块留空会回落到默认配置。
                </p>
              </div>
              <Link href="/" className="ui-btn ui-btn--quiet">查看前台 ↗</Link>
            </div>

            {appearanceJsonError && (
              <p role="alert" className="ui-alert mt-4">
                外观配置不是合法的 JSON，请检查括号与引号后重试；本次未保存任何改动。
              </p>
            )}

            <form action={updateAppearanceAction} className="mt-5">
              <AppearanceEditor initial={config.appearance} />
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button type="submit" className="ui-btn ui-btn--primary">保存外观配置</button>
                <span className="font-sans text-xs text-ink-soft">保存后前台导航与首页立即更新。</span>
              </div>
            </form>
          </section>

          <form action={updateSiteConfigAction} className="min-w-0">
          <div className="ui-panel sticky top-3 z-10 mb-6 flex flex-wrap items-center justify-between gap-3 p-3">
            <div>
              <p className="ui-panel-title">站点配置</p>
              <p className="mt-1 font-sans text-xs text-ink-soft">
                保存后前台立即可见；错误项会在对应字段下方标出。
              </p>
            </div>
            <button type="submit" className="ui-btn ui-btn--primary">
              保存站点配置
            </button>
          </div>

          <details id="settings-brand" className="admin-cfg-section" open={hasSiteError || undefined}>
            <summary className="admin-cfg-section__summary"><span className="admin-section-title">站点标识</span></summary>
            <p className="mt-3 max-w-[64ch] font-sans text-xs leading-relaxed text-ink-soft">
              决定浏览器标题、搜索结果描述、社交分享卡片与页脚品牌，保存后立即在前台生效，无需改环境变量。
            </p>
            <div className="ui-form-grid mt-5 max-w-[680px]">
              <ConfigField
                name="siteName"
                value={config.siteName}
                maxLength={60}
                error={siteError("siteName")}
                hint="出现在浏览器标题后缀、分享卡片与结构化数据中。"
              />
              <ConfigField
                name="siteDescription"
                value={config.siteDescription}
                maxLength={300}
                multiline
                error={siteError("siteDescription")}
                hint="搜索结果与社交分享的默认描述；只写可核对的事实。"
              />
              <ConfigField
                name="brandMark"
                value={config.brandMark}
                maxLength={20}
                error={siteError("brandMark")}
                hint="导航栏与页脚的短字标，建议全大写短词。"
              />
            </div>
          </details>

          <details id="settings-hero" className="admin-cfg-section" open={hasSiteError || undefined}>
            <summary className="admin-cfg-section__summary"><span className="admin-section-title">首屏文案</span></summary>
            <div className="ui-form-grid mt-5 max-w-[680px]">
              <ConfigField
                name="heroTitle"
                value={config.heroTitle}
                maxLength={120}
                error={siteError("heroTitle")}
              />
              <ConfigField
                name="heroSubtitle"
                value={config.heroSubtitle}
                maxLength={300}
                multiline
                error={siteError("heroSubtitle")}
              />
            </div>
          </details>

          <details id="settings-contact" className="admin-cfg-section" open={hasSiteError || undefined}>
            <summary className="admin-cfg-section__summary"><span className="admin-section-title">联系与合规</span></summary>
            <p className="mt-3 max-w-[64ch] font-sans text-xs leading-relaxed text-ink-soft">
              留空即不渲染对应内容。本站不写占位邮箱，也不虚构备案号。
            </p>
            <div className="ui-form-grid mt-5 max-w-[680px]">
              <ConfigField
                name="contactEmail"
                value={config.contactEmail ?? ""}
                maxLength={120}
                error={siteError("contactEmail")}
                hint="用于关于页、隐私页与页脚的侵权投诉入口。"
              />
              <ConfigField
                name="icp"
                value={config.icp ?? ""}
                maxLength={40}
                error={siteError("icp")}
              />
              <ConfigField
                name="policeIcp"
                value={config.policeIcp ?? ""}
                maxLength={40}
                error={siteError("policeIcp")}
              />
            </div>
          </details>

          <details id="settings-profile" className="admin-cfg-section" open={hasSiteError || undefined}>
            <summary className="admin-cfg-section__summary"><span className="admin-section-title">个人资料</span></summary>
            <div className="ui-form-grid mt-5 max-w-[680px]">
              <ConfigField
                name="authorName"
                value={config.authorName}
                maxLength={40}
                error={siteError("authorName")}
              />
              <ConfigField
                name="authorTitle"
                value={config.authorTitle ?? ""}
                maxLength={60}
                error={siteError("authorTitle")}
              />
              <ConfigField
                name="authorBio"
                value={config.authorBio ?? ""}
                maxLength={500}
                multiline
                error={siteError("authorBio")}
                hint="留空时关于页沿用仓库内已裁定的简介正文。"
              />
              <ConfigField
                name="authorLocation"
                value={config.authorLocation ?? ""}
                maxLength={60}
                error={siteError("authorLocation")}
              />
            </div>
          </details>

          <details id="settings-social" className="admin-cfg-section" open={hasSiteError || undefined}>
            <summary className="admin-cfg-section__summary"><span className="admin-section-title">GitHub 与社交</span></summary>
            <p className="mt-3 max-w-[64ch] font-sans text-xs leading-relaxed text-ink-soft">
              只接受 https://github.com/ 开头的公开地址；不收第三方短链，避免把不可核对的链接写进前台。
            </p>
            <div className="ui-form-grid mt-5 max-w-[680px]">
              <ConfigField
                name="githubUrl"
                value={config.githubUrl ?? ""}
                maxLength={200}
                error={siteError("githubUrl")}
                hint="个人主页，显示在关于页联系方式中。"
              />
              <ConfigField
                name="repoUrl"
                value={config.repoUrl ?? ""}
                maxLength={200}
                error={siteError("repoUrl")}
                hint="本站源码仓库；留空时关于页不显示仓库入口。"
              />
            </div>
          </details>
          </form>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-3">
          <nav className="ui-panel p-4" aria-label="设置分区导航">
            <p className="ui-panel-title">快速跳转</p>
            <ul className="mt-3 space-y-1">
              {JUMP_LINKS.map((item) => (
                <li key={item.href}>
                  <a href={item.href} className="ui-link block py-1">
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <section className="ui-panel p-4">
            <p className="ui-panel-title">集成状态</p>
            <ul className="mt-3 space-y-3">
              {integrations.map((item) => (
                <li key={item.label}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-sans text-xs text-ink">{item.label}</span>
                    <span className={`ui-chip ${item.ok ? "ui-chip--accent" : ""}`}>
                      {item.ok ? "已就绪" : "待配置"}
                    </span>
                  </div>
                  <p className="mt-1 font-sans text-xs leading-relaxed text-ink-soft">
                    {item.note}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section className="ui-panel p-4">
            <p className="ui-panel-title">登录账号显示名</p>
            <form action={updateDisplayNameAction} className="mt-4 ui-form-grid">
              <label htmlFor="display-name" className="ui-field-label">
                显示名（后台右上角，不等于作者显示名）
              </label>
              <input
                id="display-name"
                name="name"
                defaultValue={user?.name ?? ""}
                maxLength={40}
                placeholder="留空会被拒绝，最多 40 字"
                aria-invalid={invalidName || undefined}
                aria-describedby={invalidName ? "display-name-error" : undefined}
                className="ui-input"
              />
              {invalidName && (
                <p
                  id="display-name-error"
                  role="alert"
                  className="ui-alert"
                >
                  显示名不能为空，且不超过 40 字。
                </p>
              )}
              <button type="submit" className="ui-btn">保存显示名</button>
              <p className="font-sans text-xs leading-relaxed text-ink-soft">
                账号标识（handle：{user?.handle ?? "未知"}）与邮箱由 GitHub 提供，不在此修改。
              </p>
            </form>
          </section>
        </aside>
      </div>
    </>
  );
}
