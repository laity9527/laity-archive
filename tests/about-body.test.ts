/**
 * 文件：tests/about-body.test.ts
 * 描述：关于页正文配置回归——空行分段与边界、坏 JSON 回落默认、DB 行回填、
 *       默认正文含两个单源占位符（作者名/摘要口径可核对）。
 * 作者：张磊
 * 创建日期：2026-12-11
 * 修改记录：
 * - 2026-12-11: 初始创建。锁住关于页正文不进 SITE_CONFIG_FIELDS、坏数据回落与占位符单源。
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_ABOUT_PARAGRAPHS,
  DEFAULT_SITE_CONFIG,
  SITE_CONFIG_FIELDS,
  mergeSiteConfig,
  parseAboutBody,
  parseAboutBodyText,
  serializeAboutBody,
} from "../src/lib/site-config-data.ts";
import { ABOUT_DIGEST_CLAUSE } from "../src/lib/evidence-constants.ts";

test("关于页正文不进站点字段白名单，避免设置页保存时清空", () => {
  assert.ok(!(SITE_CONFIG_FIELDS as readonly string[]).includes("aboutBody"));
  assert.equal(DEFAULT_SITE_CONFIG.aboutBody.length, 4);
});

test("编辑框纯文本按空行分段，trim 每段，超过段数或字数上限返回 null", () => {
  assert.deepEqual(parseAboutBodyText("甲\n\n乙\n\n  丙  "), ["甲", "乙", "丙"]);
  assert.equal(parseAboutBodyText("   "), null);
  assert.equal(parseAboutBodyText(Array.from({ length: 13 }, (_, i) => `段${i}`).join("\n\n")), null);
  assert.equal(parseAboutBodyText("x".repeat(4001)), null);
});

test("序列化与解析可逆（段间空行）", () => {
  const paragraphs = ["第一段", "第二段", "第三段"];
  assert.deepEqual(parseAboutBodyText(serializeAboutBody(paragraphs)), paragraphs);
});

test("坏 JSON 或非字符串数组回落默认正文，合法数组原样返回", () => {
  assert.deepEqual(parseAboutBody(null), DEFAULT_ABOUT_PARAGRAPHS);
  assert.deepEqual(parseAboutBody("{bad"), DEFAULT_ABOUT_PARAGRAPHS);
  assert.deepEqual(parseAboutBody(JSON.stringify(["甲", 2])), DEFAULT_ABOUT_PARAGRAPHS);
  assert.deepEqual(parseAboutBody(JSON.stringify(["甲", "乙"])), ["甲", "乙"]);
});

test("DB 行回填：无 aboutBody 列或坏值回落默认，合法值覆盖默认", () => {
  const base = Object.fromEntries(
    SITE_CONFIG_FIELDS.map((field) => [field, DEFAULT_SITE_CONFIG[field] ?? ""])
  );
  const withoutColumn = mergeSiteConfig({ id: "default", ...base } as never);
  assert.deepEqual(withoutColumn.aboutBody, DEFAULT_ABOUT_PARAGRAPHS);

  const withValue = mergeSiteConfig({
    id: "default",
    ...base,
    aboutBody: JSON.stringify(["自定义一", "自定义二"]),
  } as never);
  assert.deepEqual(withValue.aboutBody, ["自定义一", "自定义二"]);
});

test("默认正文保留作者名与摘要口径两个占位符，摘要条款与常量同源", () => {
  const joined = DEFAULT_ABOUT_PARAGRAPHS.join("\n");
  assert.match(joined, /\{\{authorName\}\}/);
  assert.match(joined, /\{\{digestClause\}\}/);
  assert.ok(ABOUT_DIGEST_CLAUSE.length > 0);
});
