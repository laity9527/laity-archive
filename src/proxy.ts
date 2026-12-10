/**
 * 文件：src/proxy.ts
 * 描述：请求前置校验：/u/:handle/logs/:slug 与 /u/:handle/projects/:slug 未命中记录直接返回 404；/admin 全路由校验登录态
 * 作者：张磊
 * 创建日期：2026-10-30
 * 修改记录：
 * - 2026-10-30: 初始创建
 * - 2026-10-30: matcher 扩展 /admin/:path*，加登录态与白名单校验（Phase 3）
 * - 2026-10-30: matcher 扩展 /projects/:slug，404 页文案按路由类型分别给出（Phase 5a，经我批准）
 * - 2026-10-30: 未登录改跳自建 /login?callbackUrl=…，不再经 /api/auth/signin 多绕一次 307（I012-B）
 * - 2026-11-04: 白名单校验改为会话里的管理员标记，不再 import src/auth（口令比较用 node:crypto，不该被拉进前置守卫）
 * - 2026-11-05: 404 内联页背景随 D30 由 #FBFBF9 改为 #f4f1ec（只改色值，前置守卫逻辑与 matcher 一字未动）
 * - 2026-11-05: D30 A1 主墨色 #131313 → #1a1a18，共三处（body 文字、链接文字、a:hover 下边框）；
 *               同一段里的 #5C5C5C 属 A2、#E7E7E2 属 A3，本轮**故意不改**，免得回退值与令牌值不一致
 * - 2026-11-05: D30 A2 辅助灰 #5C5C5C → #625d53，两处（`.label`、`p`）；#E7E7E2 属 A3，仍未动；
 *               内联样式自成一套、拿不到 CSS 变量，故这里保持字面量与令牌同值（改令牌必须同步改这里）
 * - 2026-12-01: 可读性升级，辅助灰随全局变量 #625d53 → #514c44，`.label` 11px → 12px；
 *               其余色值与 404 判定逻辑一字未动
 * - 2026-11-05: D30 A3 分隔线 #E7E7E2 → #d9d2c5（一处：`a` 的下边框），与 globals.css 的 `--color-hairline` 同批落，避免 404 页与全站不同色（I073 豁免 3:1，实算只作留档）
 * - 2026-11-06: 第四批去英文（负责人裁断二）：404 内联页的 `404 · NOT FOUND` 改为 `404 · 页面未找到`；
 *               只改这一行文案，前置守卫逻辑、matcher 与四组色值字面量一字未动
 * - 2026-11-09: V2.0 Step 3 阶段二：matcher 改 /u/:handle/logs/:slug 与 /u/:handle/projects/:slug（阶段一
 *               已把详情路由迁进租户前缀）；从 URL 提取 handle 与 slug 传入 isPublishedLogSlug/isProjectSlug 做
 *               双层判定——层一 handle 在库里存在（lib 内 resolveUserId 不过即 false），层二 slug 命中且已发布；
 *               未知 handle 与缺日志/项目都回同一页 404，文案不泄露缺的是哪一层
 * - 2026-11-09: V2.0 Step 4-B：guardAdmin 判据由 token.isAdmin 改 token.userId 非空字符串——
 *               多租户下每个注册用户都是自己的管理员，isAdmin 布尔位随口令登录退役（数据隔离在数据层做）
 * - 2026-11-12: F26 标签聚合页真 404：matcher 增 /tags/:tag，readTagSegment + decodeTagParam/normalizeTag/
 *               hasPublishedTag 三段判定；非法值与无已发布日志的标签回同一 404，文案不泄露缺的是哪一层；
 *               四组色值字面量一字未动
 * - 2026-11-16: 大厅排序记忆（matcher 增 /logs）：带 ?sort= 时写 cookie（非默认值才重定向），
 *               不带 sort 且偏好为 published 时 307 补上参数。放在此处而非页面：
 *               页面层读 cookies() 在 PPR 边界里拿不到值（实测），proxy 每请求都能可靠读写
 * - 2026-11-16: V3.1 G2：matcher 增 /u/:handle/series/:name，双层判定 handle + 该系列是否已有
 *               已发布日志；空系列回与日志/项目/标签同一张 404（不泄露缺的是哪一层）
 * - 2026-11-16: V3.1 G2 补：matcher 增 /u/:handle/series（系列索引），至少一个已发布系列才放行
 * - 2026-11-16: G7：matcher 增 /preview/:token；哈希命中且未过期才放行，无效/过期/撤销回预览专用 404
 * - 2026-11-24: 权限收口 P1：/admin 前置守卫改用 hasAdminAccess，userId + githubHandle
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
 *               同时命中 STUDIO_GITHUB_ALLOWLIST 才放行；匿名跳转保持原样
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-10: V43 字号补漏——404 内联页链接文字 11px → 12px（12px 下限铁律）；四组色值字面量与判定逻辑未动。
*/
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { hasAdminAccess } from "@/lib/admin-access";
import { decodeTagParam, normalizeTag } from "@/lib/forms";
import { hasAnyPublishedSeries, hasPublishedSeries, hasPublishedTag, isPublishedLogSlug } from "@/lib/logs";
import { isActivePreviewToken } from "@/lib/preview";
import { isProjectSlug } from "@/lib/projects";
import { SORT_COOKIE, parseSort } from "@/lib/sort-preference";

export const config = {
  matcher: [
    "/u/:handle/logs/:slug",
    "/u/:handle/projects/:slug",
    "/u/:handle/series/:name",
    "/u/:handle/series",
    "/tags/:tag",
    "/logs",
    "/preview/:token",
    "/admin/:path*",
  ],
};

// 文案全部是常量，请求里的 slug 不会拼进 HTML
const NOT_FOUND_COPY = {
  log: {
    title: "404 · 实践不存在",
    heading: "这条实践不存在",
    hint: "它可能还没有发布，或者链接已经失效。",
    backHref: "/logs",
    backText: "← 返回实践列表",
  },
  project: {
    title: "404 · 项目不存在",
    heading: "这个项目不存在",
    hint: "链接可能失效了，也可能这个项目还没有进档案库。",
    backHref: "/projects",
    backText: "← 返回项目列表",
  },
  tag: {
    title: "404 · 标签不存在",
    heading: "这个标签不存在",
    hint: "它可能还没有已发布的实践，或者链接已经失效。",
    backHref: "/logs",
    backText: "← 返回实践列表",
  },
  series: {
    title: "404 · 系列不存在",
    heading: "这个系列不存在",
    hint: "它可能还没有已发布的实践，或者链接已经失效。",
    backHref: "/logs",
    backText: "← 返回实践列表",
  },
  preview: {
    title: "404 · 预览链接无效",
    heading: "这个预览链接不存在或已过期",
    hint: "预览链接 24 小时后自动失效，也可能已被作者撤销。",
    backHref: "/logs",
    backText: "← 返回已发布实践",
  },
};

type NotFoundKind = keyof typeof NOT_FOUND_COPY;

function notFoundHtml(kind: NotFoundKind) {
  const copy = NOT_FOUND_COPY[kind];

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${copy.title}</title>
<style>
html,body{margin:0;padding:0;background:#f4f1ec;color:#1a1a18}
body{font-family:-apple-system,"Segoe UI","Noto Sans SC",sans-serif}
main{max-width:720px;margin:0 auto;padding:112px 24px}
.label{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;letter-spacing:0.2em;color:#514c44}
h1{margin:24px 0 0;font-size:30px;font-weight:500;letter-spacing:-0.01em}
p{margin:16px 0 0;font-size:16px;line-height:1.85;color:#514c44}
a{display:inline-block;margin-top:48px;padding-bottom:2px;border-bottom:1px solid #d9d2c5;color:#1a1a18;text-decoration:none;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;letter-spacing:0.2em}
a:hover{border-bottom-color:#1a1a18}
</style>
</head>
<body>
<main>
<p class="label">404 · 页面未找到</p>
<h1>${copy.heading}</h1>
<p>${copy.hint}</p>
<a href="${copy.backHref}">${copy.backText}</a>
</main>
</body>
</html>`;
}

function notFoundResponse(kind: NotFoundKind) {
  return new NextResponse(notFoundHtml(kind), {
    status: 404,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "x-robots-tag": "noindex",
      // 记录发布后同一个 URL 必须能立刻返回 200，不能让 CDN 缓存住这一次 404
      "cache-control": "no-store",
    },
  });
}

// 从 /u/<handle>/<kind>/<slug> 提取 handle 与 slug；段可能带 URL 编码，decode 失败一律 null
function readTenantSegment(
  pathname: string,
  kind: "logs" | "projects" | "series",
) {
  if (!pathname.startsWith("/u/")) {
    return null;
  }

  const parts = pathname.slice(3).replace(/\/+$/, "").split("/");

  if (parts.length !== 3 || parts[1] !== kind) {
    return null;
  }

  const [handle, , slug] = parts;

  if (!handle || !slug) {
    return null;
  }

  try {
    return { handle: decodeURIComponent(handle), slug: decodeURIComponent(slug) };
  } catch {
    return null;
  }
}

// 从 /u/<handle>/series 提取 handle（系列索引页；与 /u/<handle>/series/<name> 区分）
function readSeriesIndex(pathname: string) {
  if (!pathname.startsWith("/u/")) {
    return null;
  }

  const parts = pathname.slice(3).replace(/\/+$/, "").split("/");

  if (parts.length !== 2 || parts[1] !== "series" || !parts[0]) {
    return null;
  }

  try {
    return decodeURIComponent(parts[0]);
  } catch {
    return null;
  }
}

// 从 /tags/<tag> 提取标签段；段可能带 URL 编码，decode 失败一律 null（与 readTenantSegment 同构）
function readTagSegment(pathname: string) {
  if (!pathname.startsWith("/tags/")) {
    return null;
  }

  const parts = pathname.slice(6).replace(/\/+$/, "").split("/");

  if (parts.length !== 1 || !parts[0]) {
    return null;
  }

  try {
    return decodeURIComponent(parts[0]);
  } catch {
    return null;
  }
}

async function guardAdmin(request: NextRequest) {
  const token = await getToken({ req: request });

  if (!hasAdminAccess(token ?? {})) {
    const callbackUrl = encodeURIComponent(request.nextUrl.pathname);
    const hasSession = typeof token?.userId === "string" && token.userId.length > 0;
    const denied = hasSession ? "&error=AUTH_001&denied=1" : "";
    return NextResponse.redirect(
      new URL(`/login?callbackUrl=${callbackUrl}${denied}`, request.url),
    );
  }

  return NextResponse.next();
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 日志大厅的排序记忆（2026-11-16）：在边缘一次做完，页面只认 URL。
  // - 带 ?sort=：把它写进 cookie（下次默认沿用）；
  // - 不带 sort 且偏好为 published：307 补上参数（只对非默认值重定向，避免 /logs 永远带参数）。
  // 之所以放在 proxy 而不是页面：页面层读 cookies 在 PPR 边界里拿不到值（实测），
  // 而 proxy 每个请求都能可靠读写 cookie。
  if (pathname === "/logs") {
    const url = request.nextUrl.clone();
    const sortParam = url.searchParams.get("sort");
    const preference = request.cookies.get(SORT_COOKIE)?.value;

    if (sortParam) {
      const response = NextResponse.next();
      response.cookies.set(SORT_COOKIE, parseSort(sortParam), {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });

      return response;
    }

    if (preference === "published") {
      url.searchParams.set("sort", "published");

      return NextResponse.redirect(url);
    }

    return NextResponse.next();
  }

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return guardAdmin(request);
  }

  // 标签聚合页（F26）：原始 pathname 解码一次 → 归一化 → 查有无已发布日志。
  // 非法值、无已发布日志的标签都回同一页 404——文案只写"不存在/可能没有已发布日志"，不泄露缺的是哪一层
  const tagHit = readTagSegment(pathname);

  if (tagHit) {
    const tag = normalizeTag(decodeTagParam(tagHit));

    if (!tag || !(await hasPublishedTag(tag))) {
      return notFoundResponse("tag");
    }

    return NextResponse.next();
  }

  // 双层判定：层一 handle 在库里存在（lib 内 resolveUserId 查不到即 false），层二 slug 命中且已发布。
  // 未知 handle、缺日志、草稿三种情形都回同一页 404——文案只写"不存在/可能未发布/链接失效"，不泄露缺的是哪一层
  const logHit = readTenantSegment(pathname, "logs");

  if (logHit) {
    return (await isPublishedLogSlug(logHit.slug, logHit.handle))
      ? NextResponse.next()
      : notFoundResponse("log");
  }

  const projectHit = readTenantSegment(pathname, "projects");

  if (projectHit) {
    return (await isProjectSlug(projectHit.slug, projectHit.handle))
      ? NextResponse.next()
      : notFoundResponse("project");
  }

  // 系列页（V3.1 / G2）：层一 handle 存在、层二该系列至少有一篇已发布；未知 handle / 空系列同回 404
  const seriesHit = readTenantSegment(pathname, "series");

  if (seriesHit) {
    return (await hasPublishedSeries(seriesHit.slug, seriesHit.handle))
      ? NextResponse.next()
      : notFoundResponse("series");
  }

  // 系列索引（/u/<handle>/series）：该 handle 至少要有一个已发布系列
  const seriesIndexHandle = readSeriesIndex(pathname);

  if (seriesIndexHandle) {
    return (await hasAnyPublishedSeries(seriesIndexHandle))
      ? NextResponse.next()
      : notFoundResponse("series");
  }

  // 公开预览（V3.1 G7）：token 哈希命中且未过期才放行；无效/过期/撤销同回 404
  if (pathname.startsWith("/preview/")) {
    const token = pathname.slice("/preview/".length).replace(/\/+$/, "");

    return token && (await isActivePreviewToken(token))
      ? NextResponse.next()
      : notFoundResponse("preview");
  }

  // matcher 只放行上面两类租户动态路由与 /admin；走到这里说明 matcher 被改宽了，放行比误拦安全
  return NextResponse.next();
}
