/**
 * 文件：tests/e2e/visual-guard.spec.ts
 * 描述：V45 视觉守卫 E2E：把前三轮临时巡检（仓库外 audit.mjs）固化为可复跑回归防线——
 *       console/pageerror、横向滚动、信息文本 <12px、空链接、破图、无名称控件六项逐页断言
 * 作者：张磊
 * 创建日期：2026-12-10
 * 修改记录：
 * - 2026-12-10: 初始创建（V45 视觉守卫固化批）：公开页两档 + 后台页两档 + 404 内联页；
 *               登录复用 fixtures.loginAsDevAdmin；只做下限与完整性判定，不固化元素数量断言
 */
import { test, expect, type ConsoleMessage, type Page } from "@playwright/test";
import { loginAsDevAdmin } from "./fixtures";

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

const PUBLIC_PAGES: ReadonlyArray<[string, string]> = [
  ["首页", "/"],
  ["实践大厅", "/logs"],
  ["项目列表", "/projects"],
  ["档案归档", "/archive"],
  ["关于", "/about"],
  ["常见问题", "/faq"],
  ["登录", "/login"],
];

const ADMIN_PAGES: ReadonlyArray<[string, string]> = [
  ["概览", "/admin"],
  ["实践列表", "/admin/logs"],
  ["设置", "/admin/settings"],
  ["问答", "/admin/faqs"],
  ["服务", "/admin/services"],
  ["媒体库", "/admin/media"],
];

type GuardMetrics = {
  overflow: number;
  smallText: string[];
  badLinks: string[];
  brokenImgs: string[];
  unnamedControls: string[];
};

// 与 audit.mjs 同口径：滚动采样后读计算样式，装饰性伪元素不进 DOM 文本节点，自然豁免
async function collectGuardMetrics(page: Page): Promise<GuardMetrics> {
  return page.evaluate(() => {
    const viewport = window.innerWidth;
    const overflow = Math.max(0, document.documentElement.scrollWidth - viewport);

    const vis = (el: Element) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.visibility !== "hidden" &&
        style.display !== "none"
      );
    };

    const desc = (el: Element) => {
      const cls = typeof (el as HTMLElement).className === "string" ? (el as HTMLElement).className : "";
      const text = (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
      return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${cls ? `.${cls.replace(/\s+/g, ".")}` : ""}${text ? ` ["${text}"]` : ""}`;
    };

    const smallText: string[] = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!vis(el)) continue;
      const hasOwnText = [...el.childNodes].some(
        (n) => n.nodeType === 3 && (n.textContent || "").trim().length > 1,
      );
      if (!hasOwnText) continue;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < 12) {
        smallText.push(`${desc(el)} @${size}px`);
        if (smallText.length >= 8) break;
      }
    }

    const badLinks: string[] = [];
    for (const el of document.querySelectorAll("a")) {
      if (!vis(el)) continue;
      const href = el.getAttribute("href");
      if (!href || href === "#" || href.trim() === "") badLinks.push(desc(el));
      if (badLinks.length >= 8) break;
    }

    const brokenImgs: string[] = [];
    for (const el of document.querySelectorAll("img")) {
      if (el.complete && el.naturalWidth === 0) {
        brokenImgs.push(el.getAttribute("src") || "(no src)");
      }
      if (brokenImgs.length >= 8) break;
    }

    const unnamedControls: string[] = [];
    for (const el of document.querySelectorAll(
      'button, a[role="button"], input[type="submit"], input[type="button"], summary',
    )) {
      if (!vis(el)) continue;
      const name = (
        el.getAttribute("aria-label") ||
        el.textContent ||
        el.getAttribute("title") ||
        (el as HTMLInputElement).value ||
        ""
      )
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 48);
      if (!name) unnamedControls.push(desc(el));
      if (unnamedControls.length >= 8) break;
    }

    return { overflow, smallText, badLinks, brokenImgs, unnamedControls };
  });
}

async function visitAndGuard(page: Page, label: string, path: string) {
  const errors: string[] = [];
  const onConsole = (msg: ConsoleMessage) => {
    if (msg.type() === "error") errors.push(`console: ${msg.text().slice(0, 240)}`);
  };
  const onPageError = (error: Error) => {
    errors.push(`pageerror: ${String(error.message).slice(0, 240)}`);
  };
  page.on("console", onConsole);
  page.on("pageerror", onPageError);

  try {
    const response = await page.goto(path, { waitUntil: "domcontentloaded", timeout: 60_000 });
    expect(response?.status(), `${label} HTTP 状态应为 200`).toBe(200);

    // 滚动采样：让懒加载内容与滚动容器参与度量，与临时巡检一致
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(300);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);

    const metrics = await collectGuardMetrics(page);

    expect(errors, `${label} console/pageerror`).toEqual([]);
    expect(metrics.overflow, `${label} 横向溢出`).toBe(0);
    expect(metrics.smallText, `${label} 信息文本 <12px`).toEqual([]);
    expect(metrics.badLinks, `${label} 空链接`).toEqual([]);
    expect(metrics.brokenImgs, `${label} 破图`).toEqual([]);
    expect(metrics.unnamedControls, `${label} 无名称控件`).toEqual([]);
  } finally {
    page.off("console", onConsole);
    page.off("pageerror", onPageError);
  }
}

test.describe("视觉守卫（V45）", () => {
  test("公开页 1440×900：六项视觉守卫零违规", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    for (const [label, path] of PUBLIC_PAGES) {
      await visitAndGuard(page, label, path);
    }
  });

  test("公开页 390×844：六项视觉守卫零违规", async ({ page }) => {
    await page.setViewportSize(MOBILE);
    for (const [label, path] of PUBLIC_PAGES) {
      await visitAndGuard(page, label, path);
    }
  });

  test("后台页 1440×900：六项视觉守卫零违规", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await loginAsDevAdmin(page);
    for (const [label, path] of ADMIN_PAGES) {
      await visitAndGuard(page, label, path);
    }
  });

  test("后台页 390×844：六项视觉守卫零违规", async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await loginAsDevAdmin(page);
    for (const [label, path] of ADMIN_PAGES) {
      await visitAndGuard(page, label, path);
    }
  });

  test("404 内联页：标签与链接字号均为 12px", async ({ page }) => {
    const response = await page.goto("/preview/definitely-invalid-token", {
      waitUntil: "domcontentloaded",
    });
    expect(response?.status()).toBe(404);

    const sizes = await page.evaluate(() => {
      const sizeOf = (selector: string) => {
        const el = document.querySelector(selector);
        return el ? parseFloat(getComputedStyle(el).fontSize) : null;
      };
      return {
        label: sizeOf(".label"),
        link: sizeOf("a"),
        hint: sizeOf("p:not(.label)"),
      };
    });

    expect(sizes.label, "404 标签字号").toBe(12);
    expect(sizes.link, "404 链接字号").toBe(12);
    expect(sizes.hint, "404 提示字号").toBe(16);
  });
});
