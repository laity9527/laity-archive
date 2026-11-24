/**
 * 文件：tests/admin-access.test.ts
 * 描述：后台白名单准入纯函数测试：逗号分隔、大小写忽略、缺配置默认拒绝
 * 作者：张磊
 * 创建日期：2026-11-24
 * 修改记录：
 * - 2026-11-24: 初始创建（权限收口 P1）
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { hasAdminAccess } from "../src/lib/admin-access.ts";

test("白名单按逗号拆分并忽略大小写与首尾空格", () => {
  const env = { STUDIO_GITHUB_ALLOWLIST: " zhanglei , Probe-Admin " };

  assert.equal(hasAdminAccess({ userId: "u1", githubHandle: "ZHANGLEI" }, env), true);
  assert.equal(hasAdminAccess({ userId: "u2", githubHandle: "probe-admin" }, env), true);
});

test("不在白名单的已登录用户默认拒绝", () => {
  const env = { STUDIO_GITHUB_ALLOWLIST: "zhanglei" };

  assert.equal(hasAdminAccess({ userId: "u2", githubHandle: "ordinary" }, env), false);
});

test("白名单缺失或为空时默认拒绝所有账号", () => {
  assert.equal(hasAdminAccess({ userId: "u1", githubHandle: "zhanglei" }, {}), false);
  assert.equal(
    hasAdminAccess(
      { userId: "u1", githubHandle: "zhanglei" },
      { STUDIO_GITHUB_ALLOWLIST: " , " },
    ),
    false,
  );
});

test("缺少 userId 或 githubHandle 时拒绝进入后台", () => {
  const env = { STUDIO_GITHUB_ALLOWLIST: "zhanglei" };

  assert.equal(hasAdminAccess({ githubHandle: "zhanglei" }, env), false);
  assert.equal(hasAdminAccess({ userId: "u1" }, env), false);
  assert.equal(hasAdminAccess({ userId: " ", githubHandle: "zhanglei" }, env), false);
});
