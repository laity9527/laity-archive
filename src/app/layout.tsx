/**
 * 文件：src/app/layout.tsx
 * 描述：全局根布局：纸白背景、中文字体与等宽字体挂载、站点元信息
 * 作者：张磊
 * 创建日期：2026-10-30
 * 修改记录：
 * - 2026-10-30: 基于脚手架创建，替换为项目元信息，去默认字体与暗色
 * - 2026-10-30: 接入 Inter / Noto Serif SC / JetBrains Mono（next/font），字体变量供全站使用
 * - 2026-11-03: 元信息升级为 metadataBase + 标题模板 + Open Graph，并挂载前台持久导航 SiteNav
 * - 2026-11-03: 挂页脚 SiteFooter（隐私入口 + ICP 备案号合规位），备案号在服务端读取后以 prop 下传
 * - 2026-11-03: 默认标题从"开发复盘证据链"改为"开发复盘档案"——对外文案只描述事实，不暗示法律效果
 * - 2026-11-12: F27 RSS 订阅：metadata 加 alternates.types 指向 /feed.xml，全站 head 自动发现（官方文档原样写法，
 *               metadataBase 已就位，相对路径渲染为绝对 URL）
 * - 2026-11-16: 重构 B1-a：body 首子元素插入主题脚本（先定 html[data-theme] 再绘制，消除闪白），
 *               html 加 suppressHydrationWarning（dataset 由脚本在 hydrate 前改写）
 * - 2026-12-01: Noto Serif SC 改为仓库内 500 字 CJK 子集 + 系统宋体回退，移除 next/font 注入；Inter / JetBrains Mono 不变
 * - 2026-12-01: 授权重构前后台视觉/菜单/排版/操作——站点描述下传页脚，页脚改三栏结构；元信息与鉴权未动
 * - 2026-12-02: V7 前台全可控——从站点配置取 appearance：导航项/公告下传 SiteNav，页脚分组下传 SiteFooter，
 *               强调色以内联 CSS 变量注入 body（仅覆盖 --accent / --color-brown），元数据与鉴权未动
 * - 2026-12-03: V14 配置一致性——暗色主题不再忽略后台强调色；由配置值派生亮一档的可读变体，
 *               浅色仍原值注入，导航/搜索/公告在两套主题下都跟随同一配置项
 * - 2026-12-04: V16 后台外壳样式拆分为独立 admin-ui.css（③ 折走段登记），避免挤占 globals.css 后窗口。
 * - 2026-12-08: V22 安全——JSON-LD 注入改 jsonForScript（尖括号转 \u003c），防后台可控字段里的
 *               </script> 闭合脚本形成存储型 XSS；结构化数据语义与元数据未动。
 * - 2026-12-10: 品牌区可配置——从 appearance.brand 下传 SiteNav（logo 图片 + 自定义两行名称），
 *               元数据、页脚、鉴权与强调色注入均未动。
 */
import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { getSiteConfig } from "@/lib/site-config";
import { jsonForScript, siteUrl } from "@/lib/site";
import "./globals.css";
import "./admin-ui.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

/**
 * 站点标识改由后台配置驱动（2026-12-01）：metadata 从静态导出改为 generateMetadata，
 * 值来自 getSiteConfig()（"use cache" + cacheTag），后台保存时按 tag 失效后重新求值。
 * 站点地址仍走 siteUrl()——域名跟随部署环境，不进后台可编辑项，避免两处真值。
 */
export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfig();

  return {
    metadataBase: new URL(siteUrl()),
    title: {
      template: `%s · ${config.siteName}`,
      default: `${config.siteName} · 厂牌官网与开发复盘档案`,
    },
    description: config.siteDescription,
    // 2026-12-01 SEO：显式声明全站可索引，封禁路由由 robots.ts 单独处理
    robots: { index: true, follow: true },
    openGraph: {
      type: "website",
      siteName: config.siteName,
      title: config.siteName,
      description: config.siteDescription,
      url: siteUrl(),
      // 分享到社交平台/IM 时有缩略图；此前全站无 OG 图，只有纯文字卡片
      images: [
        { url: "/og.png", width: 1200, height: 630, alt: config.siteName },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: config.siteName,
      description: config.siteDescription,
      images: ["/og.png"],
    },
    alternates: {
      types: {
        "application/rss+xml": "/feed.xml",
        "application/feed+json": "/feed.json",
      },
    },
  };
}

// 2026-12-01：移动端浏览器地址栏跟随主题；此前无 viewport 导出，暗色模式地址栏发白
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f1ec" },
    { media: "(prefers-color-scheme: dark)", color: "#141311" },
  ],
};

const fontVariables = [inter.variable, jetbrainsMono.variable].join(" ");

// 首屏主题：localStorage 优先，否则跟随系统。必须是阻塞脚本且在任何内容之前执行，
// 否则纸白底会先画出来再变暗（闪白）。CSP 的 script-src 已放行 inline
export const themeScript = `(function(){try{var s=localStorage.getItem("laity-theme");var m=window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.dataset.theme=s||(m?"dark":"light");}catch(e){}})();`;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const config = await getSiteConfig();
  const appearance = config.appearance;
  // 强调色由后台下发：validateAppearance 已校验为 #rrggbb，无注入风险。
  // V14：两套主题都跟随同一配置项——浅色用原值（深底墨字）；暗色由配置值混 62% + 白 38%
  // 派生亮一档的变体（默认 #7a5a3a → 约 #a18b74，对暗底 #141311 对比 ≥4.5:1），
  // 避免直接把深棕套到暗底上对比不足，也避免暗色完全无视管理员的配色设置。
  const accentCss = `html[data-theme="light"]{--accent:${appearance.accentColor};--color-brown:${appearance.accentColor}}html[data-theme="dark"]{--accent:color-mix(in srgb,${appearance.accentColor} 62%,#fff);--color-brown:var(--accent)}`;
  // 根级结构化数据，与后台站点标识同源：
  // Organization 描述站点主体；WebSite + SearchAction 让搜索引擎理解站内搜索入口（/logs?q=）。
  // 2026-12-02 V6 SEO 增量，均不引入额外查询。
  const baseUrl = siteUrl();
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: config.siteName,
    url: baseUrl,
    description: config.siteDescription,
  };
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: config.siteName,
    url: baseUrl,
    inLanguage: "zh-CN",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${baseUrl}/logs?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <html
      lang="zh-CN"
      className={`${fontVariables} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col bg-paper font-sans text-ink">
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonForScript(organizationJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonForScript(websiteJsonLd) }}
        />
        {/* 2026-12-01 a11y：跳转正文链接提到根布局，登录/后台等非公开页也能用。
            此前只在 SiteNav（公开页）与 admin/layout 各写一份，现统一为这一份。 */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:border focus:border-ink focus:bg-paper focus:px-3 focus:py-2 focus:font-mono focus:text-xs"
        >
          跳到正文
        </a>
        <style dangerouslySetInnerHTML={{ __html: accentCss }} />
        <SiteNav
          brandMark={config.brandMark}
          brand={appearance.brand}
          items={appearance.nav.filter((item) => item.visible)}
          announcement={appearance.announcement}
        />
        <div className="flex-1">{children}</div>
        <SiteFooter
          brandMark={config.brandMark}
          siteName={config.siteName}
          description={config.siteDescription}
          icp={config.icp}
          policeIcp={config.policeIcp}
          contactEmail={config.contactEmail}
          groups={appearance.footer}
        />
      </body>
    </html>
  );
}
