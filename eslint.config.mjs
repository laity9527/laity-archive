import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    // 构建守卫触发时把旧 .next 重命名的临时目录（纯构建产物，非源码）
    ".next-buildguard-*/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // 一次性诊断脚本（已在 .gitignore）：参与 lint 会让发版门禁被废弃探针碰红
    "tmp/**",
  ]),
]);

export default eslintConfig;
