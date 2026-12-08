/**
 * 文件：tests/permission-audit.test.ts
 * 描述：越权拒绝审计契约：payload 形状固定、摘要不含敏感键、12 个拒绝点全部接线。
 *       纯源码与纯函数断言，不连数据库。
 * 作者：张磊
 * 创建日期：2026-12-08
 * 修改记录：
 * - 2026-12-08: 初始创建（T11 拒绝事件写审计）。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { buildDenialAudit } from "../src/lib/permission-audit.ts";

const ROOT = process.cwd();

/** 拒绝点文件 → 该文件内 recordPermissionDenial 的调用次数；少一处即视为越权审计漏接 */
const DENIAL_SITES: Array<[string, number]> = [
  ["src/auth.ts", 1],
  ["src/app/admin/accounts/page.tsx", 1],
  ["src/app/admin/ai-settings/page.tsx", 1],
  ["src/app/admin/settings/page.tsx", 1],
  ["src/app/admin/account-actions.ts", 5],
  ["src/app/admin/ai-settings-actions.ts", 1],
  ["src/app/admin/export/route.ts", 1],
  ["src/app/api/media/sign/route.ts", 1],
  ["src/app/api/media/complete/route.ts", 1],
];

test("越权拒绝审计：动作、对象与摘要四字段口径固定", () => {
  const payload = buildDenialAudit({
    permission: "settings:write",
    role: "EDITOR",
    entry: "action",
    path: "/admin/settings",
  });

  assert.equal(payload.action, "permission.denied");
  assert.equal(payload.targetType, "permission");
  assert.equal(payload.targetId, "settings:write");
  assert.deepEqual(payload.meta, {
    role: "EDITOR",
    permission: "settings:write",
    entry: "action",
    path: "/admin/settings",
  });
});

test("越权拒绝审计：13 处调用覆盖全部拒绝分支", () => {
  for (const [file, expected] of DENIAL_SITES) {
    const source = fs.readFileSync(path.join(ROOT, file), "utf8");
    const count = (source.match(/recordPermissionDenial\(/g) ?? []).length;
    assert.equal(count, expected, `${file} 的调用数应为 ${expected}，实际 ${count}`);
  }

  // ai-settings-actions 的两个动作共用 assertSettingsWrite 守卫：记录写在守卫内，
  // 两个调用点都必须 await 它，否则拒绝会被漏记
  const aiSettings = fs.readFileSync(
    path.join(ROOT, "src/app/admin/ai-settings-actions.ts"),
    "utf8",
  );
  assert.equal(
    (aiSettings.match(/await assertSettingsWrite\(session\.role, session\.userId\)/g) ?? []).length,
    2,
    "ai-settings-actions 的两个动作都应 await 共用守卫",
  );
});
