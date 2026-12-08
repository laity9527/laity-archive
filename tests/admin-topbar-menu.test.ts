/**
 * 文件：tests/admin-topbar-menu.test.ts
 * 描述：后台顶栏用户菜单键盘导航契约：菜单角色、roving tabindex、方向键/Home/End/Esc 行为与退出按钮透传
 * 作者：张磊
 * 创建日期：2026-12-08
 * 修改记录：
 * - 2026-12-08: 初始创建（V23）——按计划 P2 #11 锁定 ARIA 菜单键盘约定，避免后续回归退化为"只有 role 没有交互"。
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

const topbarSource = readFileSync(
  path.join(process.cwd(), "src/components/admin/AdminTopbar.tsx"),
  "utf8",
);
const signOutSource = readFileSync(
  path.join(process.cwd(), "src/components/admin/SignOutButton.tsx"),
  "utf8",
);

test("用户菜单保持 ARIA menu 语义，菜单项数与实现顺序一致", () => {
  assert.match(topbarSource, /const MENU_ITEM_COUNT = 4;/);
  assert.match(topbarSource, /role="menu"/);
  // 源码里 7 处 = 用户菜单 3 个 Link + 1 个 SignOutButton 透传 + 2 处 querySelector
  // 选择器（用户菜单/新建下拉各一）+ 1 处新建下拉的 Link（批次2 步骤①）
  assert.equal((topbarSource.match(/role="menuitem"/g) ?? []).length, 7);
  assert.match(topbarSource, /querySelectorAll<HTMLElement>\('\[role="menuitem"\]'\)/);
  assert.match(topbarSource, /aria-haspopup="menu"/);
  assert.match(topbarSource, /aria-expanded=\{menuOpen\}/);
});

test("菜单项使用 roving tabindex：仅 activeIndex 对应项为 0", () => {
  for (let index = 0; index < 4; index += 1) {
    assert.match(
      topbarSource,
      new RegExp(`tabIndex=\\{activeIndex === ${index} \\? 0 : -1\\}`),
    );
  }
  assert.match(topbarSource, /items\?\.\[activeIndex\] \?\? items\?\.\[0\]/);
});

test("触发按钮与菜单体覆盖 ↑↓/Home/End/Tab/Esc 全部键盘路径", () => {
  assert.match(topbarSource, /onTriggerKeyDown/);
  assert.match(topbarSource, /event\.key !== "ArrowDown" && event\.key !== "ArrowUp"/);
  assert.match(topbarSource, /onMenuKeyDown/);
  assert.match(topbarSource, /event\.key === "Home"/);
  assert.match(topbarSource, /event\.key === "End"/);
  assert.match(topbarSource, /event\.key === "Tab"/);
  assert.match(topbarSource, /event\.key === "Escape"/);
  assert.match(topbarSource, /triggerRef\.current\?\.focus\(\)/);
});

test("退出按钮以 menuitem 角色接入菜单，且缺省调用不受影响", () => {
  assert.match(signOutSource, /role\?: "menuitem"/);
  assert.match(signOutSource, /tabIndex\?: 0 \| -1/);
  assert.match(signOutSource, /role=\{role\}/);
  assert.match(signOutSource, /tabIndex=\{tabIndex\}/);
  assert.match(topbarSource, /<SignOutButton role="menuitem" tabIndex=\{activeIndex === 3 \? 0 : -1\} \/>/);
});
