/**
 * 文件：src/app/sitemap.ts
 * 描述：生成 /sitemap.xml：站点公开路由与全部已发布内容，草稿不进入
 * 作者：张磊
 * 创建日期：2026-11-03
 * 修改记录：
 * - 2026-11-03: 初始创建，取数集中在 src/lib/sitemap-data.ts
 */
import type { MetadataRoute } from "next";
import { getSitemapEntries } from "@/lib/sitemap-data";
import { siteUrl } from "@/lib/site";

// 2026-12-01 SEO：补 changeFrequency / priority，让抓取工具能区分首页、
// 列表页与内容页的更新预期。值取静态策略，不引入额外查询。
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries = await getSitemapEntries();
  const home = `${siteUrl()}/`;

  return entries.map((entry) => {
    const isHome = entry.url === home;
    const isIndex =
      entry.url.endsWith("/logs") ||
      entry.url.endsWith("/projects") ||
      entry.url.endsWith("/tags") ||
      entry.url.endsWith("/archive");

    return {
      url: entry.url,
      lastModified: entry.lastModified,
      changeFrequency: isHome ? "daily" : isIndex ? "daily" : "weekly",
      priority: isHome ? 1 : isIndex ? 0.8 : 0.6,
    };
  });
}
