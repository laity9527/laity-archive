/**
 * 文件：src/app/about/page.tsx
 * 描述：关于页：站主简介、按职责分组的技术栈、联系方式；个人资料与链接读后台站点配置
 * 作者：张磊
 * 创建日期：2026-11-05
 * 修改记录：
 * - 2026-11-05: 初始创建。按 SPEC 的 F19 与 DESIGN 的 D31 落地——静态生成、三段内容、
 *               联系方式走 SITE_CONTACT_EMAIL（未配置不编造），仓库地址取仓库里已登记的那一个
 * - 2026-11-18: V5 Phase 0 常量单源：简介里的摘要子句改引 src/lib/evidence-constants.ts，措辞逐字未动
 * - 2026-11-20: a11y 二期 L1：仓库外链 target=_blank 补 sr-only「新窗口打开」提示
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
 * - 2026-12-01: 按负责人授权突破原裁定——作者名/头衔/简介/所在地、邮箱、GitHub 主页与仓库地址
 *               全部改读后台站点配置；未配置的行不渲染，保留"不虚构联系方式"的口径
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-03: 字体清单由「Noto Serif SC」改为「Laity Serif SC（CJK 子集 + 系统宋体回退）」，
 *               与 12-01 实际字体栈一致；只改这一处展示文字，技术栈与字体实现未动。
*/
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/site/SectionHead";
import { ABOUT_DIGEST_CLAUSE } from "@/lib/evidence-constants";
import { getSiteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "关于",
  description: "站主是谁、这个档案库记什么、用什么做，以及怎么联系。",
};

// 只写仓库里可核对的事实：不出年份、不出粉丝数、不出"多年经验"这类无法验证的说法。
// 作者名来自后台配置，其余措辞保持已裁定版本。
function getProfileParagraphs(authorName: string): string[] {
  return [
    `我是${authorName}，这个站的主人与唯一的作者：代码、文案、发布与运维都是我一个人。后台用 GitHub 账号登录，只有站主一个账号，没有第二位作者。`,
    `这里不是博客，也不放教程。它记的是判断过程——每个工程实践都成对写着 BEFORE（当时怎么判断、为什么这样做）与 AFTER（做完之后验证成什么、哪里不对），${ABOUT_DIGEST_CLAUSE}`,
    "档案里的第一条记录就是这个项目自己：laity-archive 连同它自己的实践都在库里，用同一套后台录入、同一个口径发布。之所以先把自己收进去，是因为一份讲不出真实过程的档案库，不值得别人引用。",
    "工作方式写在仓库根目录的约定里：技术栈锁定不做漂移、四道门禁全 0 才算能发版、范围外的问题记账不顺手改、凭据不进仓库也不进对话。这个站是这个工作方式的产物，也是它的证据。",
  ];
}

// 按职责分组：只列名称与用途，不带版本号——版本是实测值，唯一口径在 AGENTS.md
const STACK_GROUPS: {
  label: string;
  items: { name: string; note: string }[];
}[] = [
  {
    label: "框架",
    items: [
      { name: "Next.js", note: "App Router 全栈框架（RSC + Server Actions）" },
      { name: "React", note: "视图层" },
      { name: "TypeScript", note: "类型系统与编译" },
    ],
  },
  {
    label: "样式",
    items: [
      { name: "Tailwind CSS", note: "样式工具类（无组件库、无图标库）" },
    ],
  },
  {
    label: "数据",
    items: [
      { name: "Prisma", note: "schema、迁移与数据访问" },
      { name: "PostgreSQL", note: "数据库（Docker 容器）" },
    ],
  },
  {
    label: "鉴权",
    items: [{ name: "NextAuth.js", note: "GitHub OAuth 登录与会话" }],
  },
  {
    label: "内容",
    items: [
      { name: "react-markdown", note: "实践正文渲染，过 rehype-sanitize 消毒" },
    ],
  },
  {
    label: "存储",
    items: [{ name: "阿里云 OSS", note: "正文插图的对象存储外链" }],
  },
  {
    label: "运行时",
    items: [{ name: "Node.js", note: "运行时与内置 test runner" }],
  },
];

const FONTS: string[] = ["Inter", "Laity Serif SC", "JetBrains Mono"];

function repoLabel(url: string): string {
  const match = url.match(/github\.com\/([^/]+\/[^/]+)/);
  return match ? match[1] : url;
}

export default async function AboutPage() {
  const config = await getSiteConfig();
  const profile = getProfileParagraphs(config.authorName);

  return (
    <main id="main" className="mx-auto max-w-[720px] px-6 py-16 max-md:py-10">
      <Link
        href="/"
        className="font-sans text-xs text-ink-soft hover:text-ink"
      >
        ← 返回首页
      </Link>

      <PageHeader
        className="mt-6"
        eyebrow={config.appearance.pageIntros.about.eyebrow}
        title={config.appearance.pageIntros.about.title}
        lede={config.appearance.pageIntros.about.lede}
      />

      <section className="mt-12">
        <h2 className="font-sans text-sm text-ink-soft">个人简介</h2>
        {config.authorTitle && (
          <p className="mt-3 font-mono text-xs text-ink">{config.authorTitle}</p>
        )}
        <div className="mt-4 space-y-4 text-base leading-relaxed">
          {config.authorBio && (
            <p className="border-l-2 border-hairline pl-4 text-ink-soft">
              {config.authorBio}
            </p>
          )}
          {profile.map((paragraph) => (
            <p key={paragraph.slice(0, 16)}>{paragraph}</p>
          ))}
        </div>
      </section>

      <section className="mt-12 border-t border-hairline pt-12">
        <h2 className="font-sans text-sm text-ink-soft">技术栈</h2>

        <div className="mt-5 space-y-5">
          {STACK_GROUPS.map((group) => (
            <div
              key={group.label}
              className="sm:grid sm:grid-cols-[72px_minmax(0,1fr)] sm:gap-6"
            >
              <p className="font-sans text-xs text-ink-soft sm:pt-0.5">
                {group.label}
              </p>
              <ul className="mt-2 space-y-1.5 sm:mt-0">
                {group.items.map((item) => (
                  <li key={item.name} className="text-xs leading-relaxed">
                    <span className="font-mono text-ink">{item.name}</span>
                    <span className="font-sans text-ink-soft">
                      {" — "}
                      {item.note}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="mt-6 border-t border-hairline pt-4 font-sans text-xs leading-relaxed text-ink-soft">
          不写版本号：版本是实测值，唯一口径在 AGENTS.md。字体：
          <span className="font-mono">{FONTS.join(" · ")}</span>
          （全部开源可商用）。
        </p>
        <p className="mt-2 font-sans text-xs leading-relaxed text-ink-soft">
          依赖与许可证逐条列在
          <Link
            href="/licenses"
            className="mx-1 border-b border-transparent text-ink hover:border-ink"
          >
            开源许可
          </Link>
          页。
        </p>
      </section>

      <section className="mt-12 border-t border-hairline pt-12">
        <h2 className="font-sans text-sm text-ink-soft">联系方式</h2>
        <dl className="mt-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-baseline gap-x-4">
            <dt className="w-20 shrink-0 font-sans text-ink-soft">作者</dt>
            <dd className="font-sans text-ink">{config.authorName}</dd>
          </div>
          {config.authorLocation && (
            <div className="flex flex-wrap items-baseline gap-x-4">
              <dt className="w-20 shrink-0 font-sans text-ink-soft">所在地</dt>
              <dd className="font-sans text-ink">{config.authorLocation}</dd>
            </div>
          )}
          {config.contactEmail && (
            <div className="flex flex-wrap items-baseline gap-x-4">
              <dt className="w-20 shrink-0 font-sans text-ink-soft">邮箱</dt>
              <dd className="font-mono">
                <a
                  href={`mailto:${config.contactEmail}?subject=${encodeURIComponent("站点联系")}`}
                  className="border-b border-transparent text-ink hover:border-ink"
                >
                  {config.contactEmail}
                </a>
              </dd>
            </div>
          )}
          {config.githubUrl && (
            <div className="flex flex-wrap items-baseline gap-x-4">
              <dt className="w-20 shrink-0 font-sans text-ink-soft">GitHub</dt>
              <dd className="font-mono">
                <a
                  href={config.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="border-b border-transparent text-ink hover:border-ink"
                >
                  {repoLabel(config.githubUrl)} ↗
                  <span className="sr-only">（新窗口打开）</span>
                </a>
              </dd>
            </div>
          )}
          {config.repoUrl && (
            <div className="flex flex-wrap items-baseline gap-x-4">
              <dt className="w-20 shrink-0 font-sans text-ink-soft">代码仓库</dt>
              <dd className="font-mono">
                <a
                  href={config.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="border-b border-transparent text-ink hover:border-ink"
                >
                  {repoLabel(config.repoUrl)} ↗
                  <span className="sr-only">（新窗口打开）</span>
                </a>
              </dd>
            </div>
          )}
        </dl>
        <p className="mt-6 font-sans text-xs leading-relaxed text-ink-soft">
          以上联系信息由后台配置提供，留空的项目不会展示；本站不写占位邮箱，也不虚构社交账号与第三方主页。
          站内联系方式与数据处理的完整口径，写在
          <Link
            href="/privacy"
            className="mx-1 border-b border-transparent text-ink hover:border-ink"
          >
            隐私与数据说明
          </Link>
          页。
        </p>
      </section>
    </main>
  );
}
