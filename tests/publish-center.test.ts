/**
 * 文件：tests/publish-center.test.ts
 * 描述：发布中心纯函数回归：待发布分组顺序与计数、可见性落点映射、精选只读口径、空清单
 * 作者：张磊
 * 创建日期：2026-12-10
 * 修改记录：
 * - 2026-12-10: 批次1 只读骨架创建——钉住四类分组顺序（trace/project/service/faq）、
 *               落点由 kind 推导不新造路由、精选与 pickFeatured 同源、空清单恒返回四组零计数。
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FEATURED_RULE,
  LANDING_BY_KIND,
  groupPending,
  mapVisibility,
  toFeatured,
  type PendingItem,
  type VisibilityItem,
} from "../src/lib/publish-center-core.ts";

function pending(kind: PendingItem["kind"], id: string, iso: string): PendingItem {
  return { kind, id, title: id, updatedAt: new Date(iso), editHref: `/admin/${id}` };
}

test("空清单恒返回四类分组，计数为 0 且顺序固定", () => {
  const groups = groupPending([]);
  assert.deepEqual(groups.map((g) => g.kind), ["trace", "project", "service", "faq"]);
  assert.deepEqual(groups.map((g) => g.count), [0, 0, 0, 0]);
  assert.ok(groups.every((g) => g.items.length === 0));
});

test("分组按 kind 归类并各自按更新时间降序", () => {
  const groups = groupPending([
    pending("trace", "old", "2026-01-01T00:00:00.000Z"),
    pending("faq", "f1", "2026-03-01T00:00:00.000Z"),
    pending("trace", "new", "2026-06-01T00:00:00.000Z"),
    pending("service", "s1", "2026-02-01T00:00:00.000Z"),
  ]);
  assert.equal(groups[0].count, 2);
  assert.deepEqual(groups[0].items.map((i) => i.id), ["new", "old"]);
  assert.equal(groups[1].count, 0);
  assert.equal(groups[2].count, 1);
  assert.equal(groups[3].count, 1);
});

test("可见性落点由 kind 推导，四类都有既有公开路由，不新造路径", () => {
  const items: VisibilityItem[] = [
    { kind: "trace", id: "t1", title: "实践", landing: [] },
    { kind: "service", id: "s1", title: "服务", landing: [] },
    { kind: "faq", id: "f1", title: "问答", landing: [] },
    { kind: "project", id: "p1", title: "项目", landing: [] },
  ];
  const groups = mapVisibility(items);
  assert.deepEqual(groups.map((g) => g.count), [1, 1, 1, 1]);
  assert.ok(groups[0].items[0].landing.some((x) => x.includes("/feed.xml")));
  assert.ok(groups[0].items[0].landing.some((x) => x.includes("/logs")));
  assert.deepEqual(groups[1].items[0].landing, LANDING_BY_KIND.project);
  assert.deepEqual(groups[2].items[0].landing, LANDING_BY_KIND.service);
  assert.deepEqual(groups[3].items[0].landing, LANDING_BY_KIND.faq);
});

test("可见性空清单仍返回四类，避免页面落点缺列", () => {
  const groups = mapVisibility([]);
  assert.deepEqual(groups.map((g) => g.kind), ["trace", "project", "service", "faq"]);
  assert.ok(groups.every((g) => g.count === 0));
});

test("精选只读：复用 pickFeatured 口径——零日志不进、按日志数降序、最多 3 个", () => {
  const board = [
    { name: "A", slug: "a", count: 4, latest: new Date("2026-01-01T00:00:00.000Z") },
    { name: "B", slug: "b", count: 0, latest: null },
    { name: "C", slug: "c", count: 2, latest: new Date("2026-02-01T00:00:00.000Z") },
    { name: "D", slug: "d", count: 1, latest: new Date("2026-03-01T00:00:00.000Z") },
    { name: "E", slug: "e", count: 3, latest: new Date("2026-04-01T00:00:00.000Z") },
  ];
  const featured = toFeatured(board);
  assert.deepEqual(featured.map((f) => f.name), ["A", "E", "C"]);
  assert.ok(!featured.some((f) => f.name === "B"));
  assert.equal(featured.length, 3);
});

test("精选规则说明与 pickFeatured 同源（日志数降序 / 最近更新 / 最多 3）", () => {
  assert.match(FEATURED_RULE, /已发布日志数降序/);
  assert.match(FEATURED_RULE, /最近更新/);
  assert.match(FEATURED_RULE, /最多 3 个/);
});
