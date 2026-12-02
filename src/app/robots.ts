/**
 * 文件：src/app/robots.ts
 * 描述：生成 /robots.txt：放行公开内容，屏蔽后台与登录页，并指向 sitemap
 * 作者：张磊
 * 创建日期：2026-11-03
 * 修改记录：
 * - 2026-11-03: 初始创建
 * - 2026-12-01: 补屏蔽 /preview——预览链接虽自带 noindex meta，robots.txt 再挡一层，
 *               避免未发布内容被抓取工具从外链发现
 */
import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // 后台与登录页没有公开价值；/api 里只有运维端点；
      // /preview 是未发布内容的临时链接，页面级 noindex 之外再挡一层
      disallow: ["/admin", "/login", "/api", "/preview"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
