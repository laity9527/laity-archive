/**
 * 文件：tests/publish-center.test.ts
 * 描述：发布中心纯函数回归：待发布分组顺序与计数、可见性落点映射、精选只读口径、空清单
 * 作者：张磊
 * 创建日期：2026-12-10
 * 修改记录：
 * - 2026-12-10: 批次1 只读骨架创建——钉住四类分组顺序（trace/project/service/faq）、
 *               落点由 kind 推导不新造路由、精选与 pickFeatured 同源、空清单恒返回四组零计数。
 * - 2026-12-10: 批次2 写入闭环——补摘要截断、批次键编解码往返/非法键、可写类型（项目只读）、
 *               错误码映射与 Server Action 服务端鉴权/审计元数据契约断言。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import {
  FEATURED_RULE,
  LANDING_BY_KIND,
  buildBatchKey,
  errorLabel,
  excerptOf,
  groupPending,
  isWritableKind,
  mapVisibility,
  parseBatchKey,
  toFeatured,
  type PendingItem,
  type VisibilityItem,
} from "../src/lib/publish-center-core.ts";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

function pending(kind: PendingItem["kind"], id: string, iso: string): PendingItem {
  return { kind, id, title: id, excerpt: "摘要", updatedAt: new Date(iso), editHref: `/admin/${id}` };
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

// ===== 批次2 写入闭环的纯函数与契约断言 =====

test("摘要截断：折叠空白、前 8 字、超出加省略号、空值安全", () => {
  assert.equal(excerptOf("  A  B   C  "), "A B C");
  assert.equal(excerptOf("12345678"), "12345678");
  assert.equal(excerptOf("123456789"), "12345678…");
  assert.equal(excerptOf("  汉字测试一二三四五六七八九十"), "汉字测试一二三四…");
  assert.equal(excerptOf(null), "");
  assert.equal(excerptOf(undefined), "");
});

test("批次键编解码往返一致，四类都可编码，非法键一律拒绝", () => {
  for (const kind of ["trace", "project", "service", "faq"] as const) {
    const key = buildBatchKey(kind, "abc123");
    assert.deepEqual(parseBatchKey(key), { kind, id: "abc123" });
  }
  for (const bad of ["", "trace", "trace:", ":id", "trace:id:extra", "unknown:id", "TRACE:id"]) {
    assert.equal(parseBatchKey(bad), null, `${bad} 应为非法键`);
  }
});

test("可写类型排除 project：项目由已发布日志派生，无独立发布动作", () => {
  assert.equal(isWritableKind("trace"), true);
  assert.equal(isWritableKind("service"), true);
  assert.equal(isWritableKind("faq"), true);
  assert.equal(isWritableKind("project"), false);
});

test("错误码映射：闸门/租户/未知码都有可读原因，不隐藏失败细节", () => {
  assert.match(errorLabel("LOG_003"), /LOG_003/);
  assert.match(errorLabel("LOG_005"), /LOG_005/);
  assert.match(errorLabel("LOG_002"), /不属于当前账号/);
  assert.match(errorLabel("UNSUPPORTED"), /不支持/);
  assert.match(errorLabel("SOME_NEW_CODE"), /SOME_NEW_CODE/);
});

test("Server Action：两个动作首行 requireAdminSession 带 content:write（服务端越权直调被拒）", () => {
  const source = read("src/app/admin/publish-actions.ts");
  assert.match(source, /^"use server";/m);
  // 只数真实语句（注释里也会提到函数名，故匹配 await 调用形态），两个导出动作各一处
  const calls = source.match(/const session = await requireAdminSession\([^)]*\)/g) ?? [];
  assert.equal(calls.length, 2, "两个导出动作各须首行鉴权，不委托给公共函数");
  for (const call of calls) {
    assert.equal(call, 'const session = await requireAdminSession("content:write")');
  }
  assert.match(source, /redirect\("\/admin\?denied=1"\)/);
  // 鉴权在两个导出动作体首行（admin-action-guards 铁律），不是前端隐藏按钮可替代的
  for (const name of ["publishItemsAction", "unpublishItemsAction"]) {
    const at = source.indexOf(`export async function ${name}`);
    const segment = source.slice(at, at + 220);
    assert.match(segment, /const session = await requireAdminSession\("content:write"\)/, `${name} 首行须鉴权`);
  }
});

test("Server Action：审计统一 log.publish/log.unpublish + meta.from，且只记元数据", () => {
  const source = read("src/app/admin/publish-actions.ts");
  assert.match(source, /action === "publish" \? "log\.publish" : "log\.unpublish"/);
  assert.match(source, /from: "publish-center"/);
  assert.match(source, /targetType: entry\.kind/);
  assert.match(source, /targetId: entry\.id/);
  // 审计只带来源 + 8 位 hash 摘要，不得带正文/token/密钥字段
  assert.doesNotMatch(source, /meta: \{[\s\S]{0,200}(beforeContent|afterContent|token|secret|password)/);
  assert.match(source, /hash: outcome\.hash\.slice\(0, 8\)/);
});

test("Server Action：逐条复用既有写路径，部分成功不整体回滚", () => {
  const source = read("src/app/admin/publish-actions.ts");
  assert.match(source, /publishLog\(entry\.id, userId/);
  assert.match(source, /unpublishLog\(entry\.id, userId/);
  assert.match(source, /setServiceEnabled\(entry\.id, true, userId\)/);
  assert.match(source, /setServiceEnabled\(entry\.id, false, userId\)/);
  assert.match(source, /setFaqEnabled\(entry\.id, true, userId\)/);
  assert.match(source, /setFaqEnabled\(entry\.id, false, userId\)/);
  // 单条异常被 catch 后继续，不中断整批
  assert.match(source, /catch \(error\)[\s\S]{0,300}items\.push\(\{ key, title, ok: false, code: "EXCEPTION"/);
  assert.match(source, /const succeeded = items\.filter/);
  assert.match(source, /failed: items\.length - succeeded/);
});

test("交互组件：VIEWER 无写控件由页面服务端控制，回执 role=status 可播报", () => {
  const page = read("src/app/admin/publish/page.tsx");
  assert.match(page, /const canWrite = canWriteOf\(session\.role\)/);
  assert.match(page, /canWrite && batchItems\.length > 0[\s\S]{0,120}<PublishBatchBar/);
  const component = read("src/components/admin/PublishBatchBar.tsx");
  assert.match(component, /role="status"/);
  assert.match(component, /showModal\(\)/);
  assert.match(component, /逐条确认/);
  assert.match(component, /aria-label=\{`\$\{verb\}：\$\{item\.title\}`\}/);
});
