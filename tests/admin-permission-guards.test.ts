/**
 * 文件：tests/admin-permission-guards.test.ts
 * 描述：V24 权限收口契约：会话入口支持可选权限、写动作首行带权限参数、
 *       菜单/命令面板按权限过滤、受限 API 返回 403。纯源码结构断言，不连数据库。
 * 作者：张磊
 * 创建日期：2026-12-08
 * 修改记录：
 * - 2026-12-08: 初始创建（权限收口 P0）。
 * - 2026-12-10: 批次2 写入闭环——publish-actions.ts 加入 content:write 写动作映射，
 *               发布中心两个动作纳入统一权限门禁断言（服务端越权直调被拒）。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

/** 关键写动作 → 所需权限；映射错误即视为权限收口回归 */
const ACTION_PERMISSIONS: Record<string, string> = {
  "src/app/admin/log-actions.ts": "content:write",
  "src/app/admin/preview-actions.ts": "content:write",
  "src/app/admin/project-actions.ts": "content:write",
  "src/app/admin/series-actions.ts": "content:write",
  "src/app/admin/sync-actions.ts": "content:write",
  "src/app/admin/topic-actions.ts": "content:write",
  "src/app/admin/ai-actions.ts": "content:write",
  "src/app/admin/publish-actions.ts": "content:write",
  "src/lib/faq-actions.ts": "content:write",
  "src/lib/lead-actions.ts": "content:write",
  "src/lib/service-actions.ts": "content:write",
  "src/app/admin/upload-action.ts": "media:write",
  "src/lib/media-actions.ts": "media:write",
  "src/app/admin/settings-actions.ts": "settings:write",
};

test("会话入口支持可选权限参数，且无权限跳 denied", () => {
  const source = read("src/auth.ts");
  assert.match(source, /requireAdminSession\([\s\S]*?permission\?: Permission[\s\S]*?\)/);
  assert.match(source, /if \(permission && !hasPermission\(consoleSession\.role, permission\)\)/);
  assert.match(source, /redirect\("\/admin\?denied=1"\)/);
});

test("所有写动作首行 requireAdminSession 带正确权限参数", () => {
  for (const [file, permission] of Object.entries(ACTION_PERMISSIONS)) {
    const source = read(file);
    const calls = source.match(/requireAdminSession\([^)]*\)/g) ?? [];
    assert.ok(calls.length > 0, `${file} 未找到 requireAdminSession 调用`);
    const expected = `requireAdminSession("${permission}")`;
    for (const call of calls) {
      assert.equal(
        call,
        expected,
        `${file} 的调用 ${call} 应为 ${expected}`,
      );
    }
  }
});

test("已有显式权限守卫的动作未被本轮破坏", () => {
  const account = read("src/app/admin/account-actions.ts");
  assert.equal((account.match(/hasPermission\(session\.role, "users:manage"\)/g) ?? []).length, 5);
  const aiSettings = read("src/app/admin/ai-settings-actions.ts");
  assert.equal((aiSettings.match(/assertSettingsWrite\(session\.role, session\.userId\)/g) ?? []).length, 2);
});

test("越权重定向有可见回执，不是静默失败", () => {
  const source = read("src/app/admin/page.tsx");
  assert.match(source, /denied\?: string \| string\[\]/);
  assert.match(source, /pickParam\(query\.denied\) === "1"/);
  assert.match(source, /当前角色无权执行该操作/);
});

test("受限页面与 API 使用对应权限判据", () => {
  const guards: Array<[string, string]> = [
    ["src/app/admin/audit/page.tsx", 'requireAdminSession("audit:read")'],
    ["src/app/admin/logs/new/page.tsx", 'requireAdminSession("content:write")'],
    ["src/app/admin/logs/import/page.tsx", 'requireAdminSession("content:write")'],
    ["src/app/admin/logs/[id]/edit/page.tsx", 'requireAdminSession("content:write")'],
    ["src/app/admin/export/route.ts", 'hasPermission(session.role, "audit:read")'],
    ["src/app/api/media/sign/route.ts", 'hasPermission(session.role, "media:write")'],
    ["src/app/api/media/complete/route.ts", 'hasPermission(session.role, "media:write")'],
  ];
  for (const [file, marker] of guards) {
    assert.match(read(file), new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), file);
  }
});

test("菜单与命令面板共享权限过滤，审计与写快捷项已标注权限", async () => {
  const { ADMIN_GROUPS, ADMIN_QUICK_ACTIONS, allowedItems, searchAdminPages } =
    await import("../src/lib/admin-pages.ts");

  const audit = ADMIN_GROUPS.flatMap((group) => group.items).find(
    (item) => item.href === "/admin/audit",
  );
  assert.equal(audit?.permission, "audit:read");

  const create = ADMIN_QUICK_ACTIONS.find((item) => item.href === "/admin/logs/new");
  assert.equal(create?.permission, "content:write");

  const viewer = allowedItems([...ADMIN_GROUPS[3].items, ...ADMIN_QUICK_ACTIONS], []);
  assert.equal(viewer.some((item) => item.href === "/admin/audit"), false);
  assert.equal(viewer.some((item) => item.href === "/admin/logs/new"), false);
  assert.equal(viewer.some((item) => item.href === "/admin/stats"), true);

  const editor = allowedItems([...ADMIN_GROUPS[3].items, ...ADMIN_QUICK_ACTIONS], [
    "content:write",
  ]);
  assert.equal(editor.some((item) => item.href === "/admin/logs/new"), true);
  assert.equal(editor.some((item) => item.href === "/admin/audit"), false);

  assert.equal(searchAdminPages("新建", []).some((item) => item.href === "/admin/logs/new"), false);
  assert.equal(
    searchAdminPages("新建", ["content:write"]).some((item) => item.href === "/admin/logs/new"),
    true,
  );
});

test("角色矩阵未变：ADMIN 无设置权、EDITOR 无审计权、VIEWER 全无", async () => {
  const { hasPermission } = await import("../src/lib/permissions.ts");
  assert.equal(hasPermission("ADMIN", "users:manage"), true);
  assert.equal(hasPermission("ADMIN", "settings:write"), false);
  assert.equal(hasPermission("EDITOR", "content:write"), true);
  assert.equal(hasPermission("EDITOR", "audit:read"), false);
  assert.equal(hasPermission("VIEWER", "content:write"), false);
  assert.equal(hasPermission("VIEWER", "audit:read"), false);
});
