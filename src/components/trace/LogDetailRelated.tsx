/**
 * 文件：src/components/trace/LogDetailRelated.tsx
 * 描述：日志详情底部导航：相邻日志、相关阅读与作者反链，统一保留 no-print 行为
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: 从日志详情页提取相邻/相关/反链区，DOM 顺序、className 与链接口径不变
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
*/
import Link from "next/link";
import type { LogContext, LogContextItem } from "@/lib/logs";

export type LogDetailRelatedProps = {
  handle: string;
  context: LogContext;
  relatedLabel: string;
  backlinks: LogContextItem[];
};

export function LogDetailRelated({
  handle,
  context,
  relatedLabel,
  backlinks,
}: LogDetailRelatedProps) {
  return (
    <>
      {(context.older || context.newer) && (
        <nav
          aria-label="相邻实践"
          className="no-print mt-10 grid gap-6 border-t border-ink pt-6 sm:grid-cols-2"
        >
          {context.older ? (
            <Link
              href={`/u/${handle}/logs/${context.older.slug}`}
              className="group block"
            >
              <span className="font-mono text-xs tracking-[0.16em] text-ink-soft">
                ← 上一篇
              </span>
              <span className="mt-1 block text-sm font-medium group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">
                {context.older.title}
              </span>
            </Link>
          ) : (
            <span aria-hidden />
          )}

          {context.newer ? (
            <Link
              href={`/u/${handle}/logs/${context.newer.slug}`}
              className="group block sm:text-right"
            >
              <span className="font-mono text-xs tracking-[0.16em] text-ink-soft">
                下一篇 →
              </span>
              <span className="mt-1 block text-sm font-medium group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">
                {context.newer.title}
              </span>
            </Link>
          ) : (
            <span aria-hidden />
          )}
        </nav>
      )}

      {context.related.length > 0 && (
        <section className="no-print mt-10 border-t border-hairline pt-5">
          <h2 className="font-mono text-xs tracking-[0.18em] text-ink-soft">
            {relatedLabel}
          </h2>
          <ul className="mt-2">
            {context.related.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-hairline py-2.5"
              >
                <Link
                  href={`/u/${handle}/logs/${item.slug}`}
                  className="text-sm hover:underline hover:decoration-1 hover:underline-offset-4"
                >
                  {item.title}
                </Link>
                <span className="font-mono text-[10px] text-ink-soft">
                  {item.beforeDate.toISOString().slice(0, 10)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {backlinks.length > 0 && (
        <section className="no-print mt-10 border-t border-hairline pt-5">
          <h2 className="font-mono text-[9px] tracking-[0.18em] text-ink-soft">
            被引用
          </h2>
          <ul className="mt-2">
            {backlinks.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-hairline py-2.5"
              >
                <Link
                  href={`/u/${handle}/logs/${item.slug}`}
                  className="text-sm hover:underline hover:decoration-1 hover:underline-offset-4"
                >
                  {item.title}
                </Link>
                <span className="font-mono text-[10px] text-ink-soft">
                  {item.beforeDate.toISOString().slice(0, 10)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
