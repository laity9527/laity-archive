/**
 * 文件：tests/account-auth.test.ts
 * 描述：V10 账号密码与角色权限的纯逻辑回归：密码哈希/校验、角色矩阵、后台准入分支。
 */
import test from "node:test";
import assert from "node:assert/strict";
import { hasAdminAccess } from "../src/lib/admin-access.ts";
import { isLoginLocked, recordLoginFailure, clearLoginFailures } from "../src/lib/login-throttle.ts";
import { hasPermission, normalizeRole, permissionsForRole, ROLES } from "../src/lib/permissions.ts";
import { hashPassword, passwordIssue, verifyPassword } from "../src/lib/password.ts";

const GH_ENV = { STUDIO_GITHUB_ALLOWLIST: "zhanglei, admin" };

test("密码哈希：随机盐 + 可校验，错误密码与空值不通过", () => {
  const hash = hashPassword("correct-horse-9");
  assert.notEqual(hash, hashPassword("correct-horse-9"));
  assert.equal(verifyPassword("correct-horse-9", hash), true);
  assert.equal(verifyPassword("wrong-password", hash), false);
  assert.equal(verifyPassword("correct-horse-9", null), false);
  assert.equal(verifyPassword("correct-horse-9", "garbage"), false);
});

test("密码强度：8–128 字符", () => {
  assert.equal(passwordIssue("1234567"), "short");
  assert.equal(passwordIssue("12345678"), null);
  assert.equal(passwordIssue("x".repeat(129)), "long");
});

test("角色矩阵：OWNER 全量，ADMIN 不能改设置，EDITOR 只读内容写入，VIEWER 无权限", () => {
  assert.equal(ROLES.length, 4);
  assert.equal(permissionsForRole("OWNER").length > 0, true);
  assert.equal(hasPermission("ADMIN", "users:manage"), true);
  assert.equal(hasPermission("ADMIN", "settings:write"), false);
  assert.equal(hasPermission("EDITOR", "content:write"), true);
  assert.equal(hasPermission("EDITOR", "users:manage"), false);
  assert.equal(hasPermission("VIEWER", "content:write"), false);
  assert.equal(hasPermission("unknown", "content:write"), false);
  assert.equal(normalizeRole("OWNER"), "OWNER");
});

test("后台准入：账号密码/测试一键不走白名单；停用账号拒绝；GitHub 仍走白名单", () => {
  assert.equal(hasAdminAccess({ userId: "u1", authMethod: "password", role: "EDITOR" }, {}), true);
  assert.equal(hasAdminAccess({ userId: "u1", authMethod: "test", role: "OWNER" }, {}), true);
  assert.equal(hasAdminAccess({ userId: "u1", authMethod: "password", active: false }, {}), false);
  assert.equal(hasAdminAccess({ userId: "u1", authMethod: "github", githubHandle: "zhanglei" }, GH_ENV), true);
  assert.equal(hasAdminAccess({ userId: "u1", authMethod: "github", githubHandle: "stranger" }, GH_ENV), false);
  assert.equal(hasAdminAccess({ userId: "u1", authMethod: "github", githubHandle: "stranger" }, {}), false);
});

test("登录限速：同账号连续 5 次失败后锁定，成功清零", () => {
  const key = `probe-${Date.now()}`;
  clearLoginFailures(key);
  const now = Date.now();
  for (let i = 0; i < 5; i += 1) recordLoginFailure(key, now);
  assert.equal(isLoginLocked(key, now), true);
  clearLoginFailures(key);
  assert.equal(isLoginLocked(key, now), false);
});
