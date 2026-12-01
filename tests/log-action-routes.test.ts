/**
 * 文件：tests/log-action-routes.test.ts
 * 描述：日志动作回跳纯函数契约：登录回调、编辑/后台回跳、非法 id 与结果错误码
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: 初始创建；先于 log-action-routes 实现运行基线
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  adminLoginUrl,
  invalidLogIdUrl,
  isValidLogId,
  logAdminBackTo,
  logEditBackTo,
  logHistoryBackTo,
  resultErrorUrl,
  validationErrorUrl,
} from "../src/lib/log-action-routes.ts";

const VALID_ID = "cmabc123";

test("登录回调保持原路径与编码形状", () => {
  const cases = [
    ["/admin/logs", "/login?callbackUrl=%2Fadmin%2Flogs"],
    ["/admin/logs/import", "/login?callbackUrl=%2Fadmin%2Flogs%2Fimport"],
  ] as const;

  for (const [callbackPath, expected] of cases) {
    assert.equal(adminLoginUrl(callbackPath), expected);
  }
});

test("编辑与后台回跳按 id 形状分流，历史回跳保持原路径", () => {
  assert.equal(logEditBackTo(VALID_ID), `/admin/logs/${VALID_ID}/edit`);
  assert.equal(logEditBackTo(""), "/admin/logs/new");
  assert.equal(logEditBackTo("../bad"), "/admin/logs/new");
  assert.equal(logAdminBackTo(VALID_ID), `/admin/logs/${VALID_ID}/edit`);
  assert.equal(logAdminBackTo(""), "/admin");
  assert.equal(logAdminBackTo("../bad"), "/admin");
  assert.equal(logHistoryBackTo(VALID_ID), `/admin/logs/${VALID_ID}/history`);
});

test("非法 id 统一拒绝且不把输入拼进 URL", () => {
  const invalidIds = ["", "../bad", "abc def", "ABC123", "a".repeat(65)];

  for (const id of invalidIds) {
    assert.equal(isValidLogId(id), false);
    assert.equal(logEditBackTo(id), "/admin/logs/new");
    assert.equal(logAdminBackTo(id), "/admin");
    assert.equal(invalidLogIdUrl("/admin/logs"), "/admin/logs?error=VAL_001&field=id");
    assert.equal(invalidLogIdUrl("/admin/logs/new"), "/admin/logs/new?error=VAL_001&field=id");
    assert.equal(invalidLogIdUrl("/admin"), "/admin?error=VAL_001&field=id");
  }

  assert.equal(isValidLogId(VALID_ID), true);
  assert.equal(isValidLogId("a".repeat(64)), true);
});

test("表单校验错误保持 VAL_001 与原字段归因", () => {
  const cases = [
    ["/admin/logs/new", "title"],
    [`/admin/logs/${VALID_ID}/edit`, "id"],
    ["/admin/logs/import", "project"],
  ] as const;

  for (const [backTo, field] of cases) {
    assert.equal(validationErrorUrl(backTo, field), `${backTo}?error=VAL_001&field=${field}`);
  }

  assert.equal(invalidLogIdUrl("/admin/logs"), validationErrorUrl("/admin/logs", "id"));
});

test("保存与发布错误回跳保持编辑页或新建页形状", () => {
  const cases = [
    [`/admin/logs/${VALID_ID}/edit`, "LOG_001"],
    ["/admin/logs/new", "LOG_001"],
    [`/admin/logs/${VALID_ID}/edit`, "LOG_003"],
    [`/admin/logs/${VALID_ID}/edit`, "LOG_005"],
  ] as const;

  for (const [backTo, code] of cases) {
    assert.equal(resultErrorUrl(backTo, code), `${backTo}?error=${code}`);
  }
});

test("下架与彻底删除错误保留各自回跳页", () => {
  assert.equal(
    resultErrorUrl(`/admin/logs/${VALID_ID}/edit`, "LOG_002"),
    `/admin/logs/${VALID_ID}/edit?error=LOG_002`,
  );
  assert.equal(resultErrorUrl("/admin", "LOG_002"), "/admin?error=LOG_002");
  assert.equal(resultErrorUrl("/admin", "LOG_004"), "/admin?error=LOG_004");
});

test("快捷发布与快捷下架错误回跳日志列表", () => {
  assert.equal(resultErrorUrl("/admin/logs", "LOG_003"), "/admin/logs?error=LOG_003");
  assert.equal(resultErrorUrl("/admin/logs", "LOG_005"), "/admin/logs?error=LOG_005");
  assert.equal(resultErrorUrl("/admin/logs", "LOG_002"), "/admin/logs?error=LOG_002");
  assert.equal(invalidLogIdUrl("/admin/logs"), "/admin/logs?error=VAL_001&field=id");
});

test("导入错误保持导入页回跳与原错误码", () => {
  assert.equal(resultErrorUrl("/admin/logs/import", "LOG_001"), "/admin/logs/import?error=LOG_001");
  assert.equal(
    validationErrorUrl("/admin/logs/import", "title"),
    "/admin/logs/import?error=VAL_001&field=title",
  );
});
