/**
 * 文件：tests/admin-write-actions-visibility.test.ts
 * 描述：V29 契约——列表/详情页写操作按 content:write 隐藏，动作层守卫不变；
 *       只读入口（详情/预览/看前台/列表字段）保留。纯源码断言，不连数据库。
 *       V30（批次5 步骤①）扩至四内容页、概览与两个日志子页；
 *       V31（批次5 步骤②）扩至 media(media:write)/导出(audit:read)/跨权限链接(settings:write) 三判据。
 * 作者：张磊
 * 创建日期：2026-12-08
 * 修改记录：
 * - 2026-12-08: 初始创建（写操作权限显示收口）。
 * - 2026-12-08: 批次5 步骤①——追加 projects/series/topics/services/概览/history/preview 七处判据与隐藏断言。
 * - 2026-12-08: 批次5 步骤②——追加三判据不混用、只读入口保留、动作层守卫断言。
 * - 2026-12-09: V34 三角色走查——补概览页两处指向 /admin/settings#appearance 的入口按 settings:write 隐藏的断言。
 * - 2026-12-10: P1-2 行操作按钮化——线索列表「详情」与项目列表操作组改用 .admin-op 类，
 *               两处源码断言随类名同步；权限判据、hidden 位置与动作层守卫一字未动。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const logs = read("src/app/admin/logs/page.tsx");
const leads = read("src/app/admin/leads/page.tsx");
const faqs = read("src/app/admin/faqs/page.tsx");
const leadDetail = read("src/app/admin/leads/[id]/page.tsx");

test("四个写操作页都持有 content:write 判据", () => {
  for (const [name, source] of [
    ["实践列表", logs],
    ["线索列表", leads],
    ["问答列表", faqs],
    ["线索详情", leadDetail],
  ] as const) {
    assert.match(source, /session\.permissions\.includes\("content:write"\)/, `${name} 缺少权限判据`);
    assert.match(source, /const canWrite = session\.permissions\.includes\("content:write"\)/, `${name} canWrite 定义缺失`);
  }
});

test("实践列表：写入口隐藏，只读入口保留", () => {
  // 写操作全部带 hidden={!canWrite}
  assert.match(logs, /href="\/admin\/logs\/import" className="ui-btn ui-btn--quiet" hidden=\{!canWrite\}/);
  assert.match(logs, /href="\/admin\/logs\/new" className="ui-btn ui-btn--primary" hidden=\{!canWrite\}/);
  // V32：空态「新建第一条实践」同为 content:write 写入口，不能漏挡（VIEWER 真机走查发现）
  assert.match(logs, /href="\/admin\/logs\/new"[\s\S]{0,40}className="ui-btn ui-btn--primary mt-4"[\s\S]{0,40}hidden=\{!canWrite\}/);
  assert.match(logs, /hidden=\{!canWrite\}\s*action=\{\s*log\.isPublished/);
  assert.match(logs, /href=\{`\/admin\/logs\/\$\{log\.id\}\/edit`\}[\s\S]{0,120}hidden=\{!canWrite\}/);
  assert.match(logs, /id="bulk-form"[\s\S]{0,120}hidden=\{!canWrite\}/);
  // 预览 / 看前台只读入口不隐藏
  assert.match(logs, /href=\{`\/admin\/logs\/\$\{log\.id\}\/preview`\}[\s\S]{0,120}>\s*预览/);
  assert.match(logs, /href=\{`\/u\/\$\{log\.user\.handle\}\/logs\/\$\{log\.slug\}`\}/);
});

test("线索列表与详情：关闭/删除/回复隐藏，详情入口保留", () => {
  assert.match(leads, /action=\{closeLeadAction\} className="flex items-center gap-2" hidden=\{!canWrite\}/);
  assert.match(leads, /action=\{deleteLeadAction\} className="flex items-center gap-2" hidden=\{!canWrite\}/);
  assert.match(leads, /href=\{`\/admin\/leads\/\$\{lead\.id\}`\} className="admin-op">\s*详情/);
  // 详情页叠加状态判据，且软删除包裹在 canWrite 条件中
  assert.match(leadDetail, /\{canWrite && canReply && \(/);
  assert.match(leadDetail, /\{canWrite && canClose && \(/);
  assert.match(leadDetail, /\{canWrite && \(\s*<form action=\{deleteLeadAction\}/);
});

test("问答列表：新增/编辑/启用/删除隐藏，列表字段可读", () => {
  assert.match(faqs, /action=\{saveFaqAction\}[\s\S]{0,160}hidden=\{!canWrite\}/);
  assert.match(faqs, /action=\{setFaqEnabledAction\} className="flex items-center gap-2" hidden=\{!canWrite\}/);
  assert.match(faqs, /action=\{deleteFaqAction\} className="flex items-center gap-2" hidden=\{!canWrite\}/);
  assert.match(faqs, /href=\{`\/admin\/faqs\?id=\$\{item\.id\}`\}/);
});

test("动作层守卫未被削弱：写动作仍按权限判定", () => {
  const logActions = read("src/app/admin/log-actions.ts");
  const leadActions = read("src/lib/lead-actions.ts");
  const faqActions = read("src/lib/faq-actions.ts");
  assert.match(logActions, /requireAdminSession\("content:write"\)/);
  assert.match(leadActions, /requireAdminSession\("content:write"\)/);
  assert.match(faqActions, /requireAdminSession\("content:write"\)/);
});

// ===== 批次5 步骤①：内容写六处 =====
const projects = read("src/app/admin/projects/page.tsx");
const series = read("src/app/admin/series/page.tsx");
const topics = read("src/app/admin/topics/page.tsx");
const services = read("src/app/admin/services/page.tsx");
const overview = read("src/app/admin/page.tsx");
const history = read("src/app/admin/logs/[id]/history/page.tsx");
const preview = read("src/app/admin/logs/[id]/preview/page.tsx");

test("批次5步骤①：七页均持有 content:write 判据", () => {
  for (const [name, source] of [
    ["项目", projects], ["系列", series], ["主题", topics], ["服务", services],
    ["概览", overview], ["修订历史", history], ["预览", preview],
  ] as const) {
    assert.match(source, /const canWrite = session\.permissions\.includes\("content:write"\)/, `${name} 缺少 canWrite`);
  }
});

test("projects：写入口隐藏、表单隐藏、栅格切单列、列表字段保留", () => {
  assert.match(projects, /href="#project-form" className="ui-btn ui-btn--primary" hidden=\{!canWrite\}/);
  assert.match(projects, /ml-auto flex items-center gap-4 font-sans text-\[11px\]" hidden=\{!canWrite\}/);
  assert.match(projects, /canWrite \? "lg:grid-cols-\[minmax\(0,1fr\)_360px\]" : "lg:grid-cols-1"/);
  assert.match(projects, /lg:self-start"[\s\S]{0,40}hidden=\{!canWrite\}/);
  // 只读：项目名、slug、状态灯仍在（未被条件包裹）
  assert.match(projects, /\{project\.name\}/);
  assert.match(projects, /\{project\.slug\}/);
});

test("series / topics / services：新建表单与删除表单隐藏，列表保留", () => {
  assert.match(series, /action=\{saveSeriesAction\}[\s\S]{0,160}hidden=\{!canWrite\}/);
  assert.match(series, /action=\{deleteSeriesAction\}[\s\S]{0,160}hidden=\{!canWrite\}/);
  assert.match(topics, /action=\{saveTopicAction\}[\s\S]{0,160}hidden=\{!canWrite\}/);
  assert.match(topics, /action=\{deleteTopicAction\}[\s\S]{0,160}hidden=\{!canWrite\}/);
  assert.match(services, /action=\{saveServiceAction\}[\s\S]{0,160}hidden=\{!canWrite\}/);
  assert.match(services, /action=\{setServiceEnabledAction\}/);
  assert.match(services, /action=\{deleteServiceAction\}/);
  // 服务启用/删除包在同一 hidden 容器里
  assert.match(services, /gap-3 font-sans text-xs" hidden=\{!canWrite\}>[\s\S]{0,120}setServiceEnabledAction[\s\S]{0,800}deleteServiceAction/);
  // 只读字段仍在
  assert.match(series, /\{item\.name\}/);
  assert.match(topics, /\{item\.name\}/);
  assert.match(services, /\{item\.title\}/);
});

test("概览：新建实践/草稿编辑/GitHub 同步按 content:write 隐藏，下钻与导出保留", () => {
  assert.match(overview, /href="\/admin\/logs\/new" className="ui-btn ui-btn--primary" hidden=\{!canWrite\}/);
  assert.match(overview, /href=\{`\/admin\/logs\/\$\{log\.id\}\/edit`\} className="ui-btn" hidden=\{!canWrite\}/);
  assert.match(overview, /action=\{syncGithubAction\} className="inline" hidden=\{!canWrite\}/);
  // 导出与站点设置由步骤①的 V31 收口（各按 audit:read / settings:write 隐藏），见下方步骤②断言
  // 下钻链接仍保留
  assert.match(overview, /href="\/admin\/logs\?status=draft"/);
});

test("history / preview：重试锚定与返回编辑隐藏，只读快照与看前台保留", () => {
  assert.match(history, /action=\{retryGitAnchorAction\} hidden=\{!canWrite\}/);
  assert.match(history, /href=\{`\/admin\/logs\/\$\{log\.id\}\/edit`\} className="border-b border-ink text-ink" hidden=\{!canWrite\}/);
  assert.match(history, /href=\{`\/admin\/logs\/\$\{log\.id\}\/snapshot`\}/);
  assert.match(preview, /href=\{`\/admin\/logs\/\$\{log\.id\}\/edit`\}[\s\S]{0,120}hidden=\{!canWrite\}/);
  assert.match(preview, /看前台/);
});

test("批次5步骤①未削弱动作层守卫", () => {
  for (const [name, rel] of [
    ["project-actions", "src/app/admin/project-actions.ts"],
    ["series-actions", "src/app/admin/series-actions.ts"],
    ["topic-actions", "src/app/admin/topic-actions.ts"],
    ["service-actions", "src/lib/service-actions.ts"],
    ["sync-actions", "src/app/admin/sync-actions.ts"],
  ] as const) {
    assert.match(read(rel), /requireAdminSession\("content:write"\)/, `${name} 守卫缺失`);
  }
});

// ===== 批次5 步骤②：独立判据 media:write / audit:read / settings:write =====
const media = read("src/app/admin/media/page.tsx");
const health = read("src/app/admin/health/page.tsx");
const exportRoute = read("src/app/admin/export/route.ts");

test("批次5步骤②：media 页用 media:write，且未用 canWrite 冒充", () => {
  assert.match(media, /const canMediaWrite = session\.permissions\.includes\("media:write"\)/);
  // 判据来源独立：不得出现 content:write / canWrite 的显示判据
  assert.doesNotMatch(media, /permissions\.includes\("content:write"\)/);
  assert.doesNotMatch(media, /\bcanWrite\b/);
  // 上传组件在 page 层条件渲染
  assert.match(media, /\{canMediaWrite && <MediaUpload \/>\}/);
  // 操作列（绑定/解绑、证据、删除）整列隐藏
  assert.match(media, /font-sans text-xs" hidden=\{!canMediaWrite\}>/);
  for (const action of ["unbindMediaAction", "bindMediaAction", "setMediaEvidenceAction", "deleteMediaAction"]) {
    assert.match(media, new RegExp(`action=\\{${action}\\}`), `${action} 表单应保留 DOM`);
  }
  // 只读：文件名/状态/筛选/分页保留，空态文案不指向已隐藏入口
  assert.match(media, /\{item\.fileName\}/);
  assert.match(media, /已绑定|未绑定/);
  assert.match(media, /暂无媒体/);
  assert.doesNotMatch(media, /用上方上传入口添加/);
  // 既有 390px 溢出修复：筛选 label 可收缩、select 满宽，长轨迹名不撑破栅格
  assert.match(media, /flex min-w-0 flex-col gap-1 font-sans text-xs text-ink-soft/);
  assert.match(media, /w-full min-w-0 border border-hairline bg-transparent px-3 py-2 text-sm text-ink/);
});

test("批次5步骤②：概览导出按 audit:read、站点设置按 settings:write，与各自判据同源", () => {
  assert.match(overview, /const canAuditRead = session\.permissions\.includes\("audit:read"\)/);
  assert.match(overview, /const canSettingsWrite = session\.permissions\.includes\("settings:write"\)/);
  assert.match(overview, /href="\/admin\/export" className="ui-btn" hidden=\{!canAuditRead\}/);
  assert.match(overview, /href="\/admin\/settings" className="ui-action" hidden=\{!canSettingsWrite\}/);
  // 动作层 export route 判据确为 audit:read（显示判据与其同源，防并轨到 content:write）
  assert.match(exportRoute, /hasPermission\(session\.role, "audit:read"\)/);
});

test("概览：两处指向受限设置页的入口按 settings:write 隐藏（V34 三角色走查发现）", () => {
  // 「编辑前台菜单 →」：ADMIN / EDITOR 实测可见且点击必被拒，属死路入口
  assert.match(overview, /href="\/admin\/settings#appearance" className="ui-action" hidden=\{!canSettingsWrite\}/);
  // 模块导览里「前台外观」卡片的「后台管理 →」：按条目声明的权限隐藏
  assert.match(overview, /permission: "settings:write"/);
  assert.match(overview, /href=\{item\.admin\}[^>]*hidden=\{item\.permission/);
  assert.match(overview, /item\.permission \? !session\.permissions\.includes\(item\.permission\)/);
  // 其余五个模块的「后台管理 →」指向只读列表页，不得被一并隐藏
  assert.match(overview, /<Link href=\{item\.front\}>前台查看 →<\/Link>/);
});

test("批次5步骤②：health 配置 AI 接口隐藏，账号设置保留", () => {
  assert.match(health, /const canSettingsWrite = session\.permissions\.includes\("settings:write"\)/);
  assert.match(health, /href="\/admin\/ai-settings" className="ui-btn ui-btn--primary" hidden=\{!canSettingsWrite\}/);
  assert.match(health, /href="\/admin\/account" className="ui-btn">账号设置<\/Link>/);
  assert.doesNotMatch(health, /href="\/admin\/account"[^>]*hidden=/);
  // 动作层 ai-settings 判据未削弱
  const aiActions = read("src/app/admin/ai-settings-actions.ts");
  assert.match(aiActions, /hasPermission\(role, "settings:write"\)/);
});

test("批次5步骤②未削弱媒体动作层守卫", () => {
  for (const [name, rel] of [
    ["media-actions", "src/lib/media-actions.ts"],
    ["upload-action", "src/app/admin/upload-action.ts"],
  ] as const) {
    assert.match(read(rel), /requireAdminSession\("media:write"\)/, `${name} 守卫缺失`);
  }
  for (const [name, rel] of [
    ["media-sign", "src/app/api/media/sign/route.ts"],
    ["media-complete", "src/app/api/media/complete/route.ts"],
  ] as const) {
    assert.match(read(rel), /hasPermission\(session\.role, "media:write"\)/, `${name} 守卫缺失`);
  }
});
