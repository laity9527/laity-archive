import { defineConfig } from "@playwright/test";

// 本地默认用本机 Edge；CI（process.env.CI）改用内置的 Chromium，避免依赖 runner 未安装的 Edge。
// 两次共用 dev-admin + 一次性 postgres，不触碰生产 secrets。
const isCI = process.env.CI === "true";
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1,
  fullyParallel: false,
  reporter: [["list"]],
  use: {
    baseURL,
    channel: isCI ? undefined : "msedge",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run dev -- -p ${new URL(baseURL).port || "3100"}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DEV_LOGIN_PASSWORD: process.env.DEV_LOGIN_PASSWORD ?? "e2e-pass-2026",
      DEV_LOGIN_USER: process.env.DEV_LOGIN_USER ?? "admin",
      DEV_LOGIN_HANDLE: process.env.DEV_LOGIN_HANDLE ?? "zhanglei",
      // 固定走账号表单：flows.spec.ts 按用户名/密码登录，避免本机 .env 的测试一键开关改变页面形态
      STUDIO_TEST_LOGIN: "",
      NEXTAUTH_URL: baseURL,
    },
  },
});
