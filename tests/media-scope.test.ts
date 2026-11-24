/**
 * 文件：tests/media-scope.test.ts
 * 描述：Media 所有权范围测试：列表筛选叠加 userId，单条与写操作强制 id + userId
 * 作者：张磊
 * 创建日期：2026-11-24
 * 修改记录：
 * - 2026-11-24: 初始创建（权限收口 P2）
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  evidenceMediaWhere,
  mediaListWhere,
  mediaOwnedWhere,
} from "../src/lib/media-scope.ts";

test("媒体列表始终叠加当前 userId", () => {
  assert.deepEqual(mediaListWhere("admin-1"), { userId: "admin-1" });
});

test("traceId 筛选与 userId 条件同时生效", () => {
  assert.deepEqual(mediaListWhere("admin-1", "trace-1"), {
    userId: "admin-1",
    traceId: "trace-1",
  });
});

test("单条读取与写操作使用 id + userId 复合条件", () => {
  assert.deepEqual(mediaOwnedWhere("admin-1", "media-1"), {
    id: "media-1",
    userId: "admin-1",
  });
});

test("证据哈希清单同时限制 traceId 与 userId", () => {
  assert.deepEqual(evidenceMediaWhere("admin-1", "trace-1"), {
    userId: "admin-1",
    traceId: "trace-1",
    isEvidence: true,
    deletedAt: null,
    hash: { not: null },
  });
});
