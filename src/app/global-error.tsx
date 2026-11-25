/**
 * 文件：src/app/global-error.tsx
 * 描述：根布局失败时的全局兜底页，自含文档与样式依赖，不暴露异常细节
 * 作者：张磊
 * 创建日期：2026-11-25
 * 修改记录：
 * - 2026-11-25: 新建 global-error，接入共享兜底、retry、首页出口、挂载聚焦与错误播报
 */
"use client";

import { FallbackPage } from "@/components/site/FallbackPage";
import "./globals.css";

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="zh-CN">
      <head>
        <title>站点暂时无法显示</title>
      </head>
      <body className="min-h-screen bg-paper font-sans text-ink antialiased">
        <FallbackPage
          eyebrow="站点暂时无法显示"
          heading="这一页没能正常显示"
          description="可能是站点服务暂时出现了问题。可以再试一次，或者回到可访问的页面。"
          retry={retry}
          focusOnMount
          announce
        />
      </body>
    </html>
  );
}
