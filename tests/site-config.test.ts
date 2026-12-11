/**
 * 文件：tests/site-config.test.ts
 * 描述：站点配置数据层回归：默认值基线、表单校验、空值归一、数据库行回填
 * 作者：张磊
 * 创建日期：2026-12-01
 * 修改记录：
 * - 2026-12-01: 初始创建。后台可编辑配置上线，锁住"必填不可空、可选留空不渲染、
 *               邮箱与 GitHub 链接格式、默认值与 site.ts 同步基线"四条边界
 * - 2026-12-07: V20 补缓存分层契约：缓存标签只挂在真实查询函数上，异常兜底不得进缓存。
 * - 2026-12-11: 补生产构建门禁：构建阶段必须跳过 DB 查询，Docker builder 无库也能出件。
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  DEFAULT_SITE_CONFIG,
  FIELD_LABELS,
  SITE_CONFIG_FIELDS,
  SITE_CONFIG_ID,
  mergeSiteConfig,
  validateSiteConfig,
  type SiteConfigRow,
} from "../src/lib/site-config-data.ts";
import { siteDescription, siteName } from "../src/lib/site.ts";

function validInput(): Record<string, string> {
  return {
    siteName: DEFAULT_SITE_CONFIG.siteName,
    siteDescription: DEFAULT_SITE_CONFIG.siteDescription,
    brandMark: DEFAULT_SITE_CONFIG.brandMark,
    heroTitle: DEFAULT_SITE_CONFIG.heroTitle,
    heroSubtitle: DEFAULT_SITE_CONFIG.heroSubtitle,
    contactEmail: "",
    icp: "",
    policeIcp: "",
    authorName: DEFAULT_SITE_CONFIG.authorName,
    authorTitle: "",
    authorBio: "",
    authorLocation: "",
    githubUrl: "",
    repoUrl: "",
  };
}

test("单例主键固定，字段清单与中文标签一一对应", () => {
  assert.equal(SITE_CONFIG_ID, "default");
  assert.equal(SITE_CONFIG_FIELDS.length, 14);
  for (const field of SITE_CONFIG_FIELDS) {
    assert.ok(FIELD_LABELS[field], `${field} 缺少中文标签`);
  }
});

test("默认站点名与描述与 src/lib/site.ts 同步基线一致", () => {
  assert.equal(DEFAULT_SITE_CONFIG.siteName, siteName);
  assert.equal(DEFAULT_SITE_CONFIG.siteDescription, siteDescription);
});

test("完整合法输入通过校验，可选字段留空归一为 null", () => {
  const result = validateSiteConfig(validInput());
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.data.contactEmail, null);
  assert.equal(result.data.githubUrl, null);
  assert.equal(result.data.repoUrl, null);
  assert.equal(result.data.siteName, DEFAULT_SITE_CONFIG.siteName);
});

test("必填字段留空或纯空白被拒绝，并返回字段名", () => {
  for (const field of [
    "siteName",
    "siteDescription",
    "brandMark",
    "heroTitle",
    "heroSubtitle",
    "authorName",
  ]) {
    const input = validInput();
    input[field] = "   ";
    const result = validateSiteConfig(input);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.field, field);
  }
});

test("输入值 trim 后保存，长度按 trim 后计算", () => {
  const input = validInput();
  input.siteName = "  我的档案库  ";
  const result = validateSiteConfig(input);
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.data.siteName, "我的档案库");
});

test("超长字段被拒绝，错误消息带上限", () => {
  const input = validInput();
  input.siteName = "x".repeat(61);
  const result = validateSiteConfig(input);
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.message, /60/);
});

test("邮箱格式错误被拒绝，合法邮箱保留", () => {
  const input = validInput();
  input.contactEmail = "not-an-email";
  assert.equal(validateSiteConfig(input).ok, false);

  input.contactEmail = "hello@example.com";
  const result = validateSiteConfig(input);
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.data.contactEmail, "hello@example.com");
});

test("GitHub 链接只接受 https://github.com/ 形式，拒绝其他协议与域名", () => {
  const input = validInput();

  for (const bad of [
    "http://github.com/laity9527",
    "javascript:alert(1)",
    "https://evil.example.com/laity9527",
    "https://github.com/",
  ]) {
    input.githubUrl = bad;
    assert.equal(validateSiteConfig(input).ok, false, bad);
  }

  input.githubUrl = "https://github.com/laity9527/";
  const result = validateSiteConfig(input);
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.data.githubUrl, "https://github.com/laity9527/");
});

test("无配置行时回填全部默认值", () => {
  assert.deepEqual(mergeSiteConfig(null), DEFAULT_SITE_CONFIG);
});

test("部分字段配置时其余字段沿用默认值", () => {
  const row: SiteConfigRow = {
    id: SITE_CONFIG_ID,
    ...Object.fromEntries(SITE_CONFIG_FIELDS.map((field) => [field, null])),
    siteName: "自定义站点名",
  } as SiteConfigRow;

  const merged = mergeSiteConfig(row);
  assert.equal(merged.siteName, "自定义站点名");
  assert.equal(merged.siteDescription, DEFAULT_SITE_CONFIG.siteDescription);
  assert.equal(merged.contactEmail, null);
});

test("空字符串等同未配置，不会把必填项写成空值", () => {
  const row = {
    id: SITE_CONFIG_ID,
    ...Object.fromEntries(SITE_CONFIG_FIELDS.map((field) => [field, "  "])),
  } as SiteConfigRow;

  assert.deepEqual(mergeSiteConfig(row), DEFAULT_SITE_CONFIG);
});

test("缓存只包裹真实查询，数据库故障时回退默认值不进缓存", () => {
  const source = readFileSync(new URL("../src/lib/site-config.ts", import.meta.url), "utf8");

  // "use cache" 必须只在内层 loadSiteConfig，不能落在兜底的 getSiteConfig 上
  const cached = source.match(/async function (\w+)\([^)]*\)[^{]*\{\s*"use cache";/g) ?? [];
  assert.equal(cached.length, 1, "只应有一个缓存函数");
  assert.match(cached[0], /loadSiteConfig/);

  const cachedBody = source.slice(source.indexOf("async function loadSiteConfig"), source.indexOf("export async function getSiteConfig"));
  assert.match(cachedBody, /cacheTag\(SITE_CONFIG_CACHE_TAG\)/);
  assert.doesNotMatch(cachedBody, /try\s*\{|catch/, "缓存函数内不得吞异常，否则兜底值会被缓存");

  const outerBody = source.slice(source.indexOf("export async function getSiteConfig"));
  assert.match(outerBody, /try\s*\{/);
  assert.match(outerBody, /catch\s*\{/);
  assert.match(outerBody, /DEFAULT_SITE_CONFIG/);
});

test("生产构建阶段不查库，直接回退默认配置", () => {
  const source = readFileSync(new URL("../src/lib/site-config.ts", import.meta.url), "utf8");
  const entry = source.slice(source.indexOf("export async function getSiteConfig"));
  const guard = entry.slice(0, entry.indexOf("  try {"));

  assert.match(guard, /NEXT_PHASE === "phase-production-build"/);
  assert.match(guard, /DEFAULT_SITE_CONFIG/);
});
