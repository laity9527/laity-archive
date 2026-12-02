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

test("外观默认值：导航 8 项、页脚 2 组、五个首页区块开关齐全", () => {
  assert.equal(DEFAULT_APPEARANCE.nav.length, 8);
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
  assert.equal(parseAppearance(null).nav.length, 8);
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
  assert.equal(result.nav.length, 8);
  assert.equal(result.footer.length, 2);
  assert.equal(result.quickIndex.length, 3);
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

test("公告条截断到 160 字，页头文案留空回落默认", () => {
  const result = validateAppearance({
    announcement: "x".repeat(200),
    pageIntros: { projects: { eyebrow: "", title: "", lede: "" } },
  });
  assert.equal(result.announcement.length, 160);
  assert.equal(result.pageIntros.projects.title, DEFAULT_APPEARANCE.pageIntros.projects.title);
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
