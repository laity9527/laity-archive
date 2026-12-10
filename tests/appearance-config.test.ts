/**
 * 文件：tests/appearance-config.test.ts
 * 描述：V7 前台外观配置回归：默认值基线、坏 JSON 降级、非法链接过滤、区块显隐与强调色校验
 * 作者：张磊
 * 创建日期：2026-12-02
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_APPEARANCE,
  DEFAULT_SITE_CONFIG,
  mergeSiteConfig,
  parseAppearance,
  validateAppearance,
  type SiteConfigRow,
} from "../src/lib/site-config-data.ts";

test("外观默认值：导航 9 项含常见问题/联系、页脚 2 组、五个首页区块开关齐全", () => {
  assert.equal(DEFAULT_APPEARANCE.nav.length, 9);
  assert.ok(DEFAULT_APPEARANCE.nav.some((item) => item.href === "/faq" && item.label === "常见问题"));
  assert.ok(DEFAULT_APPEARANCE.nav.some((item) => item.href === "/lead" && item.label === "联系"));
  assert.equal(DEFAULT_APPEARANCE.footer.length, 2);
  assert.equal(DEFAULT_APPEARANCE.sections.latest.visible, true);
  assert.equal(DEFAULT_APPEARANCE.sections.metrics.visible, true);
  assert.equal(DEFAULT_APPEARANCE.accentColor, "#7a5a3a");
  assert.deepEqual(DEFAULT_SITE_CONFIG.appearance, DEFAULT_APPEARANCE);
});

test("空值 / 坏 JSON 一律回落默认，且不共享引用", () => {
  assert.deepEqual(parseAppearance(null), DEFAULT_APPEARANCE);
  assert.deepEqual(parseAppearance(""), DEFAULT_APPEARANCE);
  assert.deepEqual(parseAppearance("{坏 JSON"), DEFAULT_APPEARANCE);
  const a = parseAppearance(null);
  a.nav.pop();
  assert.equal(parseAppearance(null).nav.length, 9);
});

test("非法链接（javascript / 外链 / 空 href）被丢弃，合法站内路径保留", () => {
  const result = validateAppearance({
    nav: [
      { label: "首页", href: "/", visible: true },
      { label: "外链", href: "https://evil.example", visible: true },
      { label: "脚本", href: "javascript:alert(1)", visible: true },
      { label: "空", href: "", visible: true },
    ],
  });
  assert.equal(result.nav.length, 1);
  assert.equal(result.nav[0].label, "首页");
});

test("整组导航被清空时回落默认，避免前台出现空导航", () => {
  const result = validateAppearance({ nav: [], footer: [], quickIndex: [] });
  assert.equal(result.nav.length, 9);
  assert.equal(result.footer.length, 2);
  assert.equal(result.quickIndex.length, 4);
});

test("旧 V7 外观 JSON 读取时自动升级：案例改工程实践，问答/联系进一级菜单", () => {
  const legacy = parseAppearance(JSON.stringify({
    ...DEFAULT_APPEARANCE,
    schemaVersion: undefined,
    nav: DEFAULT_APPEARANCE.nav.filter((item) => item.href !== "/lead").map((item) =>
      item.href === "/logs" ? { ...item, label: "案例" } :
      item.href === "/faq" ? { ...item, label: "问答" } : item,
    ),
    heroActions: DEFAULT_APPEARANCE.heroActions.map((item) =>
      item.href === "/logs" ? { ...item, label: "浏览案例" } : item,
    ),
    quickIndex: DEFAULT_APPEARANCE.quickIndex.slice(0, 3),
    sections: { ...DEFAULT_APPEARANCE.sections, lead: { visible: true, title: "合作线索" } },
    pageIntros: { ...DEFAULT_APPEARANCE.pageIntros, lead: { eyebrow: "CONTACT", title: "合作线索", lede: "旧文案" } },
  }));
  assert.equal(legacy.schemaVersion, 3);
  assert.equal(legacy.nav.find((item) => item.href === "/logs")?.label, "实践");
  assert.equal(legacy.nav.find((item) => item.href === "/faq")?.label, "常见问题");
  assert.ok(legacy.nav.some((item) => item.href === "/lead" && item.label === "联系"));
  assert.deepEqual(legacy.nav.map((item) => item.href), DEFAULT_APPEARANCE.nav.map((item) => item.href));
  assert.ok(legacy.quickIndex.some((item) => item.href === "/faq"));
  assert.ok(legacy.quickIndex.some((item) => item.href === "/lead"));
  assert.equal(legacy.heroActions[0].label, "浏览实践");
  assert.equal(legacy.sections.lead.title, "联系我们");
  assert.equal(legacy.pageIntros.lead.title, "联系我们");
});

test("强调色只接受 #rrggbb，其他一律回落", () => {
  for (const bad of ["red", "#fff", "#12345", "rgb(1,2,3)", "#gggggg", "javascript:"]) {
    assert.equal(validateAppearance({ accentColor: bad }).accentColor, "#7a5a3a", bad);
  }
  assert.equal(validateAppearance({ accentColor: "#1A2b3C" }).accentColor, "#1A2b3C");
});

test("区块显隐与标题可改，标题超长截断", () => {
  const result = validateAppearance({
    sections: {
      latest: { visible: false, title: "最新动态" },
      services: { visible: true, title: "x".repeat(80) },
      metrics: { visible: false },
    },
  });
  assert.equal(result.sections.latest.visible, false);
  assert.equal(result.sections.latest.title, "最新动态");
  assert.equal(result.sections.services.title.length, 40);
  assert.equal(result.sections.metrics.visible, false);
});

test("指标条标签可配置：自定义生效，超长截断，留空/缺失回落默认", () => {
  const result = validateAppearance({
    metricLabels: { practices: "复盘数", projects: "x".repeat(30), topics: "" },
  });
  assert.equal(result.metricLabels.practices, "复盘数");
  assert.equal(result.metricLabels.projects.length, 12);
  assert.equal(result.metricLabels.topics, DEFAULT_APPEARANCE.metricLabels.topics);
  const withoutLabels = validateAppearance({ ...DEFAULT_APPEARANCE, metricLabels: undefined });
  assert.deepEqual(withoutLabels.metricLabels, DEFAULT_APPEARANCE.metricLabels);
});

test("旧外观 JSON 的 cases 指标标签平滑升级为 practices", () => {
  const legacy = validateAppearance({
    metricLabels: { cases: "旧实践标签", projects: "项目", topics: "主题" },
  });
  assert.equal(legacy.metricLabels.practices, "旧实践标签");
  assert.equal("cases" in legacy.metricLabels, false);
  const newerWins = validateAppearance({
    metricLabels: { cases: "旧值", practices: "新值" },
  });
  assert.equal(newerWins.metricLabels.practices, "新值");
});

test("品牌区默认值：logoUrl 空、主名 LAITY、副标题项目档案库", () => {
  assert.deepEqual(DEFAULT_APPEARANCE.brand, {
    logoUrl: "",
    name: "LAITY",
    subtitle: "项目档案库",
  });
  // 旧外观 JSON 无 brand 时回落默认，不共享引用
  const legacy = parseAppearance(JSON.stringify({ ...DEFAULT_APPEARANCE, brand: undefined }));
  assert.deepEqual(legacy.brand, DEFAULT_APPEARANCE.brand);
  legacy.brand.name = "改动";
  assert.equal(parseAppearance(null).brand.name, "LAITY");
});

test("品牌 logoUrl 只收站内路径与 https 直链，危险协议/超长一律回落空", () => {
  const base = { name: "LAITY", subtitle: "项目档案库" };
  assert.equal(validateAppearance({ brand: { ...base, logoUrl: "/brand/logo.png" } }).brand.logoUrl, "/brand/logo.png");
  assert.equal(
    validateAppearance({ brand: { ...base, logoUrl: "https://bucket.oss-cn-hangzhou.aliyuncs.com/logs/a.png" } }).brand.logoUrl,
    "https://bucket.oss-cn-hangzhou.aliyuncs.com/logs/a.png",
  );
  for (const bad of ["javascript:alert(1)", "data:image/png;base64,xx", "http://evil.test/x.png", "//evil.test/x", "x".repeat(301)]) {
    assert.equal(validateAppearance({ brand: { ...base, logoUrl: bad } }).brand.logoUrl, "", bad);
  }
});

test("品牌主名/副标题可自定义，超长截断、留空回落默认", () => {
  const result = validateAppearance({
    brand: { logoUrl: "", name: "张磊档案", subtitle: "x".repeat(40) },
  });
  assert.equal(result.brand.name, "张磊档案");
  assert.equal(result.brand.subtitle.length, 24);
  const blank = validateAppearance({ brand: { name: "", subtitle: "" } });
  assert.equal(blank.brand.name, "LAITY");
  assert.equal(blank.brand.subtitle, "项目档案库");
});

test("公告条截断到 160 字，页头文案留空回落默认", () => {
  const result = validateAppearance({
    announcement: "x".repeat(200),
    pageIntros: { projects: { eyebrow: "", title: "", lede: "" } },
  });
  assert.equal(result.announcement.length, 160);
  assert.equal(result.pageIntros.projects.title, DEFAULT_APPEARANCE.pageIntros.projects.title);
});

test("V2 外观配置升级到 V3：纠正联系菜单位置并补齐快捷入口", () => {
  const v2 = parseAppearance(JSON.stringify({
    ...DEFAULT_APPEARANCE,
    schemaVersion: 2,
    nav: [
      ...DEFAULT_APPEARANCE.nav.filter((item) => item.href !== "/lead"),
      { label: "联系", href: "/lead", visible: true },
    ],
    quickIndex: DEFAULT_APPEARANCE.quickIndex.slice(0, 3),
  }));
  assert.equal(v2.schemaVersion, 3);
  assert.deepEqual(v2.nav.map((item) => item.href), DEFAULT_APPEARANCE.nav.map((item) => item.href));
  assert.ok(v2.quickIndex.some((item) => item.href === "/faq"));
  assert.ok(v2.quickIndex.some((item) => item.href === "/lead"));
});

test("mergeSiteConfig 携带 appearance，坏 JSON 不拖垮站点文案", () => {
  const row = {
    id: "default",
    appearance: "not-json",
    siteName: "自定义站名",
  } as SiteConfigRow & { appearance: string };
  const merged = mergeSiteConfig(row);
  assert.equal(merged.siteName, "自定义站名");
  assert.deepEqual(merged.appearance, DEFAULT_APPEARANCE);
});

test("mergeSiteConfig 升级旧库里的案例/问答文案", () => {
  const row = {
    id: "default",
    siteDescription: "厂牌档案：每个案例都记发布时间。",
    heroSubtitle: "开发日志与问答统一在这里查看。",
  } as SiteConfigRow;
  const merged = mergeSiteConfig(row);
  assert.equal(merged.siteDescription, "厂牌档案：每条实践都记发布时间。");
  assert.equal(merged.heroSubtitle, "工程实践与常见问题统一在这里查看。");
});
