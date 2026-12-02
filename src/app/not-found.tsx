/**
 * 文件：src/app/not-found.tsx
 * 描述：未匹配路由的 404 页：与 /logs、/projects 的专属 404 同一套纸白版式，给出可用的去处
 * 作者：张磊
 * 创建日期：2026-11-03
 * 修改记录：
 * - 2026-11-03: 初始创建。此前只有 Proxy 处理的两个路由有定制 404，其余地址落到框架默认页
 * - 2026-11-25: 改用共享 FallbackPage，保持原 404 文案并补首页出口，不主动聚焦或播报
 * - 2026-11-25: 关闭共享首页出口，保持日志/作品两个内容入口与“两个入口”原文案一致
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
*/
import { FallbackPage } from "@/components/site/FallbackPage";

export default function NotFound() {
  return (
    <FallbackPage
      eyebrow="404 · 页面不存在"
      heading="这个地址本站没有对应页面"
      description="可能是链接失效，也可能是本站把内容下架或删除了。可以从下面两个入口继续逛。"
      showHome={false}
      links={[
        { href: "/logs", label: "全部工程实践 →" },
        { href: "/projects", label: "作品档案 →" },
      ]}
    />
  );
}
