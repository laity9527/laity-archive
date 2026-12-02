/**
 * 文件：src/components/admin/LogEditForm.tsx
 * 描述：日志编辑主表单、保存/发布操作与发布前检查；字段和 ARIA 契约保持原样
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: Phase 3 从编辑页提取主表单，action、字段 name 与 className 保持不变
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
*/
import { publishLogAction, saveLogAction } from "@/app/admin/log-actions";
import { Editor } from "@/components/admin/Editor";
import { PublishCheck } from "@/components/admin/PublishCheck";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { LogEditSensitiveHits } from "@/components/admin/LogEditLifecycle";
import type { AdminLogForEdit } from "@/components/admin/LogEditHeader";
import { PUBLISH_ACTION_NOTE } from "@/lib/evidence-constants";
import { LIMITS, SLUG_SOURCE } from "@/lib/forms";
import type { SensitiveHit } from "@/lib/sensitive-scan";

type LogEditFormProps = {
  log: AdminLogForEdit;
  projects: { id: string; name: string }[];
  seriesNames: string[];
  beforeDate: string;
  afterDate: string;
  errorCode: string | undefined;
  hits: SensitiveHit[];
  blocking: SensitiveHit[];
  bad: (field: string) => boolean;
};

export function LogEditForm({
  log,
  projects,
  seriesNames,
  beforeDate,
  afterDate,
  errorCode,
  hits,
  blocking,
  bad,
}: LogEditFormProps) {
  return (
    <form
      id="log-edit-form"
      action={saveLogAction}
      className="mt-10 grid gap-6 md:grid-cols-2"
    >
      <input type="hidden" name="id" value={log.id} />

      <div className="sticky top-0 z-10 -mx-1 flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-hairline bg-paper/95 px-1 py-3 md:col-span-2">
        <div className="flex flex-wrap items-center gap-4">
          <SubmitButton
            label="保存修改"
            pendingLabel="保存中…"
            className="border-b border-ink font-sans text-xs text-ink disabled:text-ink-soft"
          />
          {!log.isPublished && (
            <SubmitButton
              label="保存并发布"
              pendingLabel="发布中…"
              formAction={publishLogAction}
              className="border border-ink px-4 py-2 font-sans text-xs text-ink disabled:text-ink-soft"
            />
          )}
        </div>
        <span className="font-sans text-[10px] text-ink-soft">
          {log.isPublished
            ? "已发布的实践一保存就退回草稿，需要重新发布"
            : PUBLISH_ACTION_NOTE}
        </span>
        {!log.isPublished && blocking.length > 0 && (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name="sensitiveConfirmed"
              className="border border-ink"
            />
            <span className="font-sans text-[11px] text-ink">
              已核对上述 {blocking.length} 类命中，仍要发布
            </span>
          </label>
        )}
      </div>

      <PublishCheck
        formId="log-edit-form"
        initial={{
          title: log.title,
          beforeContent: log.beforeContent,
          afterContent: log.afterContent ?? "",
          lessonLearned: log.lessonLearned ?? "",
          tags: log.tags.join(", "),
          hasHash: Boolean(log.contentHash),
        }}
      />

      <label className="flex flex-col gap-2">
        <span className="font-sans text-[10px] text-ink-soft">标题</span>
        <input
          name="title"
          defaultValue={log.title}
          required
          maxLength={LIMITS.title}
          aria-invalid={bad("title") || undefined}
          aria-describedby={bad("title") ? "form-error" : undefined}
          className="border border-hairline bg-transparent px-3 py-2 text-sm text-ink"
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-sans text-[10px] text-ink-soft">标识</span>
        <input
          name="slug"
          defaultValue={log.slug}
          required
          pattern={SLUG_SOURCE}
          aria-invalid={bad("slug") || undefined}
          aria-describedby={bad("slug") ? "form-error" : undefined}
          className="border border-hairline bg-transparent px-3 py-2 font-mono text-sm text-ink"
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-sans text-[10px] text-ink-soft">项目</span>
        <select
          name="projectId"
          defaultValue={log.projectId}
          className="border border-hairline bg-transparent px-3 py-2 text-sm text-ink"
        >
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-sans text-[10px] text-ink-soft">{
          `标签（逗号分隔，最多 ${LIMITS.tags} 个，可空）`
        }</span>
        <input
          name="tags"
          defaultValue={log.tags.join(", ")}
          aria-invalid={bad("tags") || undefined}
          aria-describedby={bad("tags") ? "form-error" : undefined}
          className="border border-hairline bg-transparent px-3 py-2 font-mono text-sm text-ink"
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-sans text-[10px] text-ink-soft">系列（可空）</span>
        <input
          name="series"
          defaultValue={log.series ?? ""}
          maxLength={LIMITS.series}
          list="series-options"
          aria-invalid={bad("series") || undefined}
          aria-describedby={bad("series") ? "form-error" : undefined}
          className="border border-hairline bg-transparent px-3 py-2 text-sm text-ink"
        />
        <datalist id="series-options">
          {seriesNames.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-sans text-[10px] text-ink-soft">BEFORE 日期（本地时间，存库转 UTC）</span>
        <input
          type="datetime-local"
          name="beforeDate"
          defaultValue={beforeDate}
          className="border border-hairline bg-transparent px-3 py-2 font-mono text-sm text-ink"
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-sans text-[10px] text-ink-soft">AFTER 日期（可空）</span>
        <input
          type="datetime-local"
          name="afterDate"
          defaultValue={afterDate}
          className="border border-hairline bg-transparent px-3 py-2 font-mono text-sm text-ink"
        />
      </label>

      <div className="md:col-span-2">
        <Editor
          initialBefore={log.beforeContent}
          initialAfter={log.afterContent ?? ""}
          draftKey={log.id}
          restoreDraft={Boolean(errorCode)}
          initialAiAssisted={log.isAiAssisted}
        />
      </div>

      <label className="flex flex-col gap-2 md:col-span-2">
        <span className="font-sans text-[10px] text-ink-soft">
          经验总结（Markdown，可空）
        </span>
        <textarea
          name="lessonLearned"
          defaultValue={log.lessonLearned ?? ""}
          maxLength={LIMITS.lesson}
          aria-invalid={bad("lessonLearned") || undefined}
          aria-describedby={bad("lessonLearned") ? "form-error" : undefined}
          rows={4}
          className="w-full border border-hairline bg-transparent px-3 py-2 font-mono text-[12px] leading-relaxed text-ink"
        />
      </label>

      <label className="flex flex-col gap-2 md:col-span-2">
        <span className="font-sans text-[10px] text-ink-soft">
          裁决（PENDING 待验证 / VERIFIED 已验证 / OVERTURNED 被推翻；发布时冻结进版本行）
        </span>
        <select
          name="verdict"
          defaultValue={log.verdict ?? "PENDING"}
          aria-invalid={bad("verdict") || undefined}
          aria-describedby={bad("verdict") ? "form-error" : undefined}
          className="border border-hairline bg-transparent px-3 py-2 text-sm text-ink"
        >
          <option value="PENDING">待验证</option>
          <option value="VERIFIED">已验证</option>
          <option value="OVERTURNED">被推翻</option>
        </select>
      </label>

      <label className="flex flex-col gap-2 md:col-span-2">
        <span className="font-sans text-[10px] text-ink-soft">
          裁决依据（裁决为「被推翻」时必填，发布时校验 LOG_005）
        </span>
        <textarea
          name="verdictNote"
          defaultValue={log.verdictNote ?? ""}
          maxLength={LIMITS.verdictNote}
          aria-invalid={bad("verdictNote") || undefined}
          aria-describedby={bad("verdictNote") ? "form-error" : undefined}
          rows={3}
          className="w-full border border-hairline bg-transparent px-3 py-2 font-sans text-[12px] leading-relaxed text-ink"
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-sans text-[10px] text-ink-soft">范围（涉及哪些模块，可空）</span>
        <textarea
          name="scopeMd"
          defaultValue={log.scopeMd ?? ""}
          maxLength={LIMITS.element}
          aria-invalid={bad("scopeMd") || undefined}
          aria-describedby={bad("scopeMd") ? "form-error" : undefined}
          rows={3}
          className="w-full border border-hairline bg-transparent px-3 py-2 font-sans text-[12px] leading-relaxed text-ink"
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-sans text-[10px] text-ink-soft">风险（可能破坏什么，可空）</span>
        <textarea
          name="riskMd"
          defaultValue={log.riskMd ?? ""}
          maxLength={LIMITS.element}
          aria-invalid={bad("riskMd") || undefined}
          aria-describedby={bad("riskMd") ? "form-error" : undefined}
          rows={3}
          className="w-full border border-hairline bg-transparent px-3 py-2 font-sans text-[12px] leading-relaxed text-ink"
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-sans text-[10px] text-ink-soft">回滚（怎么退回，可空）</span>
        <textarea
          name="rollbackMd"
          defaultValue={log.rollbackMd ?? ""}
          maxLength={LIMITS.element}
          aria-invalid={bad("rollbackMd") || undefined}
          aria-describedby={bad("rollbackMd") ? "form-error" : undefined}
          rows={3}
          className="w-full border border-hairline bg-transparent px-3 py-2 font-sans text-[12px] leading-relaxed text-ink"
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-sans text-[10px] text-ink-soft">影响（谁会受影响，可空）</span>
        <textarea
          name="impactMd"
          defaultValue={log.impactMd ?? ""}
          maxLength={LIMITS.element}
          aria-invalid={bad("impactMd") || undefined}
          aria-describedby={bad("impactMd") ? "form-error" : undefined}
          rows={3}
          className="w-full border border-hairline bg-transparent px-3 py-2 font-sans text-[12px] leading-relaxed text-ink"
        />
      </label>

      <LogEditSensitiveHits hits={hits} />
    </form>
  );
}
