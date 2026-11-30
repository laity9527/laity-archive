/**
 * 文件：tests/e2e/playwright.error-boundary.config.ts
 * 描述：BT-11 故障注入 E2E 配置：按场景以独立端口启动 dev，注入不可达数据库或非法根布局 URL
 * 作者：张磊
 * 创建日期：2026-11-25
 * 修改记录：
 * - 2026-11-25: 初始创建（RSC 与 global-error 的真实故障环境，不改生产源码）
 * - 2026-11-25: 就绪探针改用 /robots.txt，避免故障环境根路由本身不可用导致 webServer 超时
 * - 2026-11-25: 支持 BT11_SERVER=prod，使用生产构建执行稳定故障 E2E；dev 仍用于响应头矩阵
 * - 2026-11-25: webServer 显式使用仓库根目录，确保 standalone 相对路径正确解析
 * - 2026-11-25: 生产模式改从 .next/standalone 目录启动，避免静态资源路径错位导致客户端不 hydrate
 * - 2026-11-25: 启动前补拷 .next/static 与 public，复刻 Docker standalone 阶段并恢复客户端 hydrate
 * - 2026-11-25: 根布局故障改为 render-phase 注入，避开模块求值错误早于 global-error 的假阴性
 * - 2026-11-25: preload 固化为 tests/e2e 夹具，避免配置依赖会被清理的 tmp 文件
 */
import { defineConfig } from "@playwright/test";
import path from "node:path";

const repositoryRoot = path.resolve(__dirname, "../..");

const fault = process.env.BT11_FAULT;
const production = process.env.BT11_SERVER === "prod";
const port = fault === "root-layout" ? 3102 : 3101;
const baseURL = `http://localhost:${port}`;
const env: Record<string, string> = {
  DEV_LOGIN_PASSWORD: "e2e-pass-2026",
  DEV_LOGIN_USER: "admin",
  DEV_LOGIN_HANDLE: "zhanglei",
  NEXTAUTH_URL: baseURL,
  PORT: String(port),
  HOSTNAME: "localhost",
};

if (fault === "rsc") {
  env.DATABASE_URL = "postgresql://laity:laity@127.0.0.1:1/laity";
}

if (fault === "root-layout") {
  env.SITE_ICP = "BT11_ROOT_LAYOUT_RENDER_FAULT";
  const preload = path.resolve(repositoryRoot, "tests/e2e/bt11-root-layout-fault.cjs");
  env.NODE_OPTIONS = [process.env.NODE_OPTIONS, `--require=${preload}`]
    .filter(Boolean)
    .join(" ");
}

export default defineConfig({
  testDir: ".",
  testMatch: "error-boundary.spec.ts",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1,
  fullyParallel: false,
  reporter: [["list"]],
  use: {
    baseURL,
    channel: "msedge",
    trace: "retain-on-failure",
  },
  webServer: {
    cwd: repositoryRoot,
    command: production
      ? 'node -e "const fs=require(\'node:fs\');fs.cpSync(\'.next/static\',\'.next/standalone/.next/static\',{recursive:true});if(fs.existsSync(\'public\'))fs.cpSync(\'public\',\'.next/standalone/public\',{recursive:true})" && node .next/standalone/server.js'
      : `npm run dev -- -p ${port}`,
    url: `${baseURL}/robots.txt`,
    reuseExistingServer: false,
    timeout: 120_000,
    env,
  },
});
