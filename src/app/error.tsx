/**
 * 文件：src/app/error.tsx
 * 描述：前台渲染错误边界：出错时给可重试出口，不把内部异常细节暴露给访客
 * 作者：张磊
 * 创建日期：2026-11-03
 * 修改记录：
 * - 2026-11-03: 初始创建
 * - 2026-11-25: 改用共享 FallbackPage 与 retry 契约，补齐挂载聚焦和错误播报
 */
"use client";

import { FallbackPage } from "@/components/site/FallbackPage";

// 有意不接 error prop：异常文本可能带内部路径与参数，不显示也不落到浏览器控制台
export default function Error({ retry }: { retry: () => void }) {
  return (
    <FallbackPage
      eyebrow="渲染出错了"
      heading="这一页没能正常显示"
      description="可能是数据库连接或内容读取出了问题。可以再试一次，或者回到可访问的页面。"
      retry={retry}
      focusOnMount
      announce
    />
  );
}
