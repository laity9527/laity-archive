/**
 * 文件：src/components/admin/LogEditLifecycle.tsx
 * 描述：日志编辑页敏感命中提示、下架与彻底删除区；保留原确认与写动作绑定
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: Phase 3 从编辑页提取敏感命中与发布生命周期操作，DOM 保持不变
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
*/
import { deleteLogAction, unpublishLogAction } from "@/app/admin/log-actions";
import { SubmitButton } from "@/components/admin/SubmitButton";
import type { AdminLogForEdit } from "@/components/admin/LogEditHeader";
import type { SensitiveHit } from "@/lib/sensitive-scan";

export function LogEditSensitiveHits({ hits }: { hits: SensitiveHit[] }) {
  return (
    <>
      {hits.length > 0 && (
        <div className="md:col-span-2 border border-ink px-4 py-3">
          <p className="font-sans text-[10px] text-ink">
            发布前核对 · 命中 {hits.length} 类形态
          </p>
          <ul className="mt-3 grid gap-1 font-sans text-[11px] leading-relaxed text-ink-soft">
            {hits.map((hit) => (
              <li key={hit.code}>
                {hit.advisory ? "提示" : "阻截"} · {hit.label} ×{hit.count} ·{" "}
                {hit.samples.join(" / ")}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] leading-relaxed text-ink-soft">
            这只是形态判断，会误报（示例数据、占位串都算）。阻截类请先删改；
            确认没有可撤回的公开内容时，勾选上面的确认再发布。
          </p>
        </div>
      )}
    </>
  );
}

export function LogEditLifecycle({ log }: { log: AdminLogForEdit }) {
  return (
    <>
      {log.isPublished && (
        <form
          action={unpublishLogAction}
          className="mt-8 border-t border-hairline pt-6"
        >
          <input type="hidden" name="id" value={log.id} />
          <SubmitButton
            label="下架"
            pendingLabel="下架中…"
            className="border border-ink px-4 py-2 font-mono text-[11px] tracking-[0.2em] text-ink disabled:text-ink-soft"
          />
          <span className="ml-6 font-mono text-[10px] text-ink-soft">
            下架 = 前台立即不可见，保留历史摘要与发布时间，正文不动
          </span>
        </form>
      )}

      <form action={deleteLogAction} className="mt-6 border-t border-hairline pt-6">
        <input type="hidden" name="id" value={log.id} />
        <p className="font-mono text-[10px] leading-relaxed text-ink-soft">
          彻底删除 = 正文、摘要与发布时间一起从库里消失，不可恢复；只是想暂时不公开请用上面的「下架」。
          正文里引用过的图片对象不会被删（那把密钥只有写入权限），由存储桶生命周期规则清理。
        </p>
        <div className="mt-3 flex flex-wrap items-baseline gap-4">
          <input
            name="confirmSlug"
            placeholder={`原样输入 ${log.slug}`}
            aria-label={`删除确认：原样输入这条实践的标识 ${log.slug}`}
            className="border border-ink bg-transparent px-3 py-2 font-mono text-[11px] text-ink"
          />
          <SubmitButton
            label="彻底删除"
            pendingLabel="删除中…"
            confirmMessage="确认要彻底删除吗？此操作不可恢复。"
            className="border border-ink px-4 py-2 font-mono text-[11px] tracking-[0.2em] text-ink disabled:text-ink-soft"
          />
        </div>
      </form>
    </>
  );
}
