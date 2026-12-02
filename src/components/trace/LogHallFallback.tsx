/**
 * 文件：src/components/trace/LogHallFallback.tsx
 * 描述：日志大厅页面外壳与 PPR 骨架，覆盖搜索区、双侧筛选、结果头和 200px 时间轴列表占位
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: 从日志大厅页面提取页面外壳和全部 fallback，结构与尺寸保持不变
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
*/
import type { ReactNode } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/site/SectionHead";

export function LogHallShell({ children }: { children: ReactNode }) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="logs-route mx-auto max-w-[1200px] px-6 py-16 max-md:py-10"
    >
      <style>{`html:has(.logs-route){scrollbar-gutter:stable;}`}</style>
      <PageHeader className="mb-10" title="工程实践"
        action={<Link href="/archive" className="border-b border-transparent text-xs text-ink-soft hover:border-ink hover:text-ink">按年月归档 →</Link>} />
      {children}
    </main>
  );
}

export function LogRailFallback() {
  return (
    <div aria-hidden className="space-y-7">
      <div className="space-y-1.5">
        {Array.from({ length: 8 }).map((_, index) => (
          <div
            key={index}
            className="flex min-h-[36px] items-center justify-between gap-3 py-1"
          >
            <div className="h-px w-24 bg-hairline" />
            <div className="h-px w-6 bg-hairline" />
          </div>
        ))}
      </div>
      <div className="border-t border-hairline pt-4">
        <div className="mb-3 h-px w-16 bg-hairline" />
        <div className="space-y-1.5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="flex min-h-[36px] items-center justify-between gap-3 py-1"
            >
              <div className="h-px w-20 bg-hairline" />
              <div className="h-px w-6 bg-hairline" />
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-hairline pt-4">
        <div className="h-px w-16 bg-hairline" />
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-px w-16 bg-hairline" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function LogResultHeaderFallback() {
  return (
    <div
      aria-hidden
      className="mb-5 flex h-[45px] items-baseline gap-4 border-b border-hairline pb-3"
    >
      <div className="h-px w-20 bg-hairline" />
      <div className="ml-auto h-px w-32 bg-hairline" />
    </div>
  );
}

export function LogsFallback() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">加载中…</span>
      <div aria-hidden className="mb-6 flex items-baseline gap-3">
        <div className="h-[29px] w-[420px] max-w-full flex-1 border-b border-hairline" />
        <div className="h-[21px] w-14 border-b border-ink" />
      </div>
      <div
        aria-hidden
        className="grid gap-10 lg:grid-cols-[180px_minmax(0,1fr)] lg:gap-12"
      >
        <aside>
          <div className="border-y border-hairline py-3 lg:hidden">
            <div className="flex items-baseline justify-between gap-3">
              <div className="h-4 w-12 bg-hairline" />
              <div className="h-4 w-8 bg-hairline" />
            </div>
          </div>
          <div className="hidden space-y-7 lg:block">
            <div className="space-y-1.5">
              {Array.from({ length: 8 }).map((_, index) => (
                <div
                  key={index}
                  className="flex min-h-[36px] items-center justify-between gap-3 py-1"
                >
                  <div className="h-px w-24 bg-hairline" />
                  <div className="h-px w-6 bg-hairline" />
                </div>
              ))}
            </div>
            <div className="border-t border-hairline pt-4">
              <div className="mb-3 h-px w-16 bg-hairline" />
              <div className="space-y-1.5">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex min-h-[36px] items-center justify-between gap-3 py-1"
                  >
                    <div className="h-px w-20 bg-hairline" />
                    <div className="h-px w-6 bg-hairline" />
                  </div>
                ))}
              </div>
            </div>
            <div className="border-t border-hairline pt-4">
              <div className="h-px w-16 bg-hairline" />
              <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="h-px w-16 bg-hairline" />
                ))}
              </div>
            </div>
          </div>
        </aside>
        <div className="min-w-0">
          <div className="mb-5 flex h-[45px] items-baseline gap-4 border-b border-hairline pb-3">
            <div className="h-px w-20 bg-hairline" />
            <div className="ml-auto h-px w-32 bg-hairline" />
          </div>
          <div className="@container border-t border-ink">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="flex flex-col gap-6 border-b border-hairline py-8 md:flex-row md:gap-10"
              >
                <div className="w-full shrink-0 space-y-6 @[36rem]:w-[200px]">
                  <div className="space-y-2">
                    <div className="h-px w-16 bg-hairline" />
                    <div className="h-px w-28 bg-hairline" />
                  </div>
                  <div className="space-y-2">
                    <div className="h-px w-16 bg-hairline" />
                    <div className="h-px w-28 bg-hairline" />
                  </div>
                </div>
                <div className="flex-1 space-y-3">
                  <div className="h-px w-24 bg-hairline" />
                  <div className="h-px w-3/4 bg-hairline" />
                  <div className="h-px w-full bg-hairline" />
                  <div className="h-px w-2/3 bg-hairline" />
                  <div className="h-px w-40 bg-hairline" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
