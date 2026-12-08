/**
 * 文件：src/components/admin/AdminPageHeader.tsx
 * 描述：后台统一页面头——业务域标识 + 标题 + 说明 + 主次动作区，收敛此前两套标题风格；
 *       只用 globals.css 既有令牌类，不引入圆角/阴影/图标库/新色值（视觉铁律）。
 * 作者：张磊
 * 创建日期：2026-12-04
 * 修改记录：
 * - 2026-12-04: 初始创建——四段结构统一，窄屏动作区整行换行，视觉只复用既有令牌类。
 * - 2026-12-08: V26 步骤②——标题字阶 font-serif text-3xl → font-sans text-xl；域标识、说明、动作区与全局字体令牌未动。
 */
import type { ReactNode } from "react";

export function AdminPageHeader({
  domain,
  title,
  description,
  actions,
}: {
  domain: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line-strong pb-5">
      <div className="min-w-0 max-w-[72ch]">
        <p className="ui-kicker">{domain}</p>
        <h1 className="mt-2 font-sans text-xl font-medium tracking-tight text-ink">
          {title}
        </h1>
        <p className="mt-2 font-sans text-xs leading-relaxed text-ink-soft">
          {description}
        </p>
      </div>
      {actions ? (
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
