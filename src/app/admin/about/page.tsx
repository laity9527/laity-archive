/**
 * 文件：src/app/admin/about/page.tsx
 * 描述：关于页独立编辑入口——正文段落、页面导语、个人资料三区分开保存，互不覆盖；
 *       技术栈/字体为代码单源，在此只读展示并给出修改落点说明。
 * 作者：张磊
 * 创建日期：2026-12-11
 * 修改记录：
 * - 2026-12-11: 初始创建。正文经 about-actions 写 aboutBody 独立列（空行分段），导语覆写
 *               appearance.pageIntros.about，个人资料复用 site-config 白名单；三个表单各自提交。
 */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireAdminSession } from "@/auth";
import {
  updateAboutBodyAction,
  updateAboutIntroAction,
  updateAboutProfileAction,
} from "@/app/admin/about-actions";
import { FieldErrorFocus } from "@/components/admin/FieldErrorFocus";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { pickParam } from "@/lib/forms";
import { hasPermission } from "@/lib/permissions";
import { recordPermissionDenial } from "@/lib/permission-audit";
import { getSiteConfig } from "@/lib/site-config";
import {
  FIELD_LABELS,
  serializeAboutBody,
  type SiteConfigField,
} from "@/lib/site-config-data";

export const metadata: Metadata = {
  title: "关于页编辑",
  robots: { index: false, follow: false },
};

export const instant = false;

type AboutPageProps = {
  searchParams: Promise<{
    error?: string | string[];
    field?: string | string[];
    saved?: string | string[];
  }>;
};

type ProfileFieldProps = {
  name: SiteConfigField;
  value: string;
  hint?: string;
  error?: string;
  multiline?: boolean;
  maxLength: number;
};

function ProfileField({
  name,
  value,
  hint,
  error,
  multiline,
  maxLength,
}: ProfileFieldProps) {
  const id = `cfg-${name}`;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className="ui-field">
      <label htmlFor={id} className="ui-field-label">{FIELD_LABELS[name]}</label>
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
        <p id={errorId} role="alert" className="ui-alert mt-1">{error}</p>
      ) : hint ? (
        <p id={hintId} className="font-sans text-xs leading-relaxed text-ink-soft">{hint}</p>
      ) : null}
    </div>
  );
}

export default async function AdminAboutPage({ searchParams }: AboutPageProps) {
  const params = await searchParams;
  const errorCode = pickParam(params.error);
  const errorField = pickParam(params.field);
  const saved = pickParam(params.saved);
  await connection();
  const session = await requireAdminSession();

  if (!session) {
    redirect("/login?callbackUrl=%2Fadmin%2Fabout");
  }
  if (!hasPermission(session.role, "settings:write")) {
    await recordPermissionDenial(session, "settings:write", "page", "/admin/about");
    redirect("/admin?denied=1");
  }

  const config = await getSiteConfig();
  const profileError = (field: SiteConfigField) =>
    errorCode === "VAL_001" && errorField === field
      ? `请检查${FIELD_LABELS[field]}（不能为空、不能超长、格式需正确）。`
      : undefined;
  const bodyError = errorCode === "BODY";
  const intro = config.appearance.pageIntros.about;

  return (
    <>
      <AdminPageHeader
        domain="CONTENT · 页面"
        title="关于页"
        description="关于页的正文、页头与个人资料在这里集中维护；保存后立即在前台生效。"
        actions={<Link href="/about" className="ui-btn ui-btn--quiet">查看关于页 ↗</Link>}
      />

      {saved === "body" && (
        <p role="status" className="ui-alert mt-6">简介正文已保存，前台关于页已同步更新。</p>
      )}
      {saved === "intro" && (
        <p role="status" className="ui-alert mt-6">页面导语已保存，关于页页头已同步更新。</p>
      )}
      {saved === "profile" && (
        <p role="status" className="ui-alert mt-6">个人资料已保存，关于页与全站署名已同步更新。</p>
      )}
      <FieldErrorFocus idPrefix="cfg-" />

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0">
          {/* 1. 简介正文 */}
          <section id="about-body" className="ui-panel mb-6 scroll-mt-6 p-5">
            <p className="ui-kicker">ABOUT BODY · 简介正文</p>
            <h2 className="admin-section-title mt-2">个人简介段落</h2>
            <p className="mt-3 max-w-[70ch] font-sans text-xs leading-relaxed text-ink-soft">
              每段之间用一个空行分隔。正文里可写{" "}
              <code className="font-mono">{"{{authorName}}"}</code> 与{" "}
              <code className="font-mono">{"{{digestClause}}"}</code>{" "}
              两个占位符，前台会分别替换为当前作者名与「SHA-256 摘要可一字一字对」的既定口径——
              这样改正文不会改掉这两处可核对事实。最多 12 段、正文合计不超过 4000 字。
            </p>
            {bodyError && (
              <p role="alert" className="ui-alert mt-4">
                正文不能为空，且不能超过 12 段或 4000 字；本次未保存任何改动。
              </p>
            )}
            <form action={updateAboutBodyAction} className="mt-5">
              <label htmlFor="aboutBodyText" className="ui-field-label">简介正文</label>
              <textarea
                id="aboutBodyText"
                name="aboutBodyText"
                defaultValue={serializeAboutBody(config.aboutBody)}
                rows={16}
                className="ui-input font-serif"
              />
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="submit" className="ui-btn ui-btn--primary">保存正文</button>
                <span className="font-sans text-xs text-ink-soft">保存后前台关于页立即更新。</span>
              </div>
            </form>
          </section>

          {/* 2. 页面导语 */}
          <section id="about-intro" className="ui-panel mb-6 scroll-mt-6 p-5">
            <p className="ui-kicker">PAGE INTRO · 页面导语</p>
            <h2 className="admin-section-title mt-2">关于页页头</h2>
            <form action={updateAboutIntroAction} className="ui-form-grid mt-5 max-w-[680px]">
              <div className="ui-field">
                <label htmlFor="aboutEyebrow" className="ui-field-label">眉题</label>
                <input id="aboutEyebrow" name="aboutEyebrow" defaultValue={intro.eyebrow} maxLength={60} className="ui-input" />
              </div>
              <div className="ui-field">
                <label htmlFor="aboutTitle" className="ui-field-label">标题</label>
                <input id="aboutTitle" name="aboutTitle" defaultValue={intro.title} maxLength={60} className="ui-input" />
              </div>
              <div className="ui-field">
                <label htmlFor="aboutLede" className="ui-field-label">导语</label>
                <textarea id="aboutLede" name="aboutLede" defaultValue={intro.lede} rows={2} maxLength={300} className="ui-input" />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" className="ui-btn ui-btn--primary">保存导语</button>
                <span className="font-sans text-xs text-ink-soft">仅改关于页页头，不影响其他页面导语。</span>
              </div>
            </form>
          </section>

          {/* 3. 个人资料 */}
          <section id="about-profile" className="ui-panel mb-6 scroll-mt-6 p-5">
            <p className="ui-kicker">PROFILE · 个人资料</p>
            <h2 className="admin-section-title mt-2">署名与联系方式</h2>
            <p className="mt-3 max-w-[70ch] font-sans text-xs leading-relaxed text-ink-soft">
              这里的作者名会同步进简介正文的 {"{{authorName}}"} 占位符；留空的联系方式不会在前台展示。
              本站不写占位邮箱，也不虚构社交账号。
            </p>
            <form action={updateAboutProfileAction} className="ui-form-grid mt-5 max-w-[680px]">
              <ProfileField name="authorName" value={config.authorName} maxLength={40} error={profileError("authorName")} hint="正文 {{authorName}} 占位符替换为这个名字。" />
              <ProfileField name="authorTitle" value={config.authorTitle ?? ""} maxLength={60} error={profileError("authorTitle")} />
              <ProfileField name="authorBio" value={config.authorBio ?? ""} maxLength={500} multiline error={profileError("authorBio")} hint="显示在简介段落上方的引用块。" />
              <ProfileField name="authorLocation" value={config.authorLocation ?? ""} maxLength={60} error={profileError("authorLocation")} />
              <ProfileField name="contactEmail" value={config.contactEmail ?? ""} maxLength={120} error={profileError("contactEmail")} />
              <ProfileField name="githubUrl" value={config.githubUrl ?? ""} maxLength={200} error={profileError("githubUrl")} hint="https://github.com/用户 形式的公开主页。" />
              <ProfileField name="repoUrl" value={config.repoUrl ?? ""} maxLength={200} error={profileError("repoUrl")} hint="https://github.com/用户/仓库 形式的代码仓库。" />
              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" className="ui-btn ui-btn--primary">保存个人资料</button>
                <span className="font-sans text-xs text-ink-soft">同步影响全站署名与关于页联系方式。</span>
              </div>
            </form>
          </section>
        </div>

        {/* 侧栏：只读说明与跳转 */}
        <aside className="min-w-0">
          <div className="ui-panel p-5">
            <p className="ui-kicker">READ ONLY · 代码单源</p>
            <h2 className="admin-section-title mt-2">技术栈与字体</h2>
            <p className="mt-3 font-sans text-xs leading-relaxed text-ink-soft">
              技术栈分组与字体清单随代码事实维护，不在这里改。版本口径以仓库约定为准，
              避免后台改出一个与代码不符的版本号。
            </p>
            <p className="mt-3 font-sans text-xs leading-relaxed text-ink-soft">
              需要调整时改 <code className="font-mono">src/app/about/page.tsx</code> 中的
              {" "}<code className="font-mono">STACK_GROUPS</code> 与{" "}
              <code className="font-mono">FONTS</code> 常量，按常规门禁发版。
            </p>
          </div>
          <div className="ui-panel mt-6 p-5">
            <p className="ui-kicker">NAVIGATE · 相关</p>
            <div className="mt-3 flex flex-col gap-2 font-sans text-xs">
              <Link href="/admin/settings#appearance" className="text-ink hover:underline">外观与导航设置 →</Link>
              <Link href="/about" className="text-ink hover:underline">查看前台关于页 ↗</Link>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
