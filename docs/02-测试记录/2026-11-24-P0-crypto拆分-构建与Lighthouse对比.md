# P0 crypto 拆分：构建与 Lighthouse 前后对比报告

> 状态：历史快照

- 日期：2026-11-24
- 基线 commit：`96f1805a3a15164b4ef4f3bfd5323d3f5c7f2a9f`
- 优化后 build ID：`uVOi8md7Ce8IG1YQtJWLT`
- 范围：仅拆分 `canonical-hash` 的客户端/服务端边界；不改业务规则、UI、核验文案、打印样式、schema、迁移、权限、a11y、sitemap、图片字体或 Markdown Editor。
- 提交状态：未提交，等待负责人 commit 授权；软著 HTML 材料按裁定延后单独批次处理。

## 一、结论

1. **P0 包体目标达成**：`crypto-browserify` 的 453,739B raw / 136,391B gzip chunk 已从客户端产物消失；日志详情与 `/verify/[hash]` 首屏 JS 分别净减 450,750B 与 450,636B。
2. **哈希行为未变**：三组哈希测试 20/20，全量测试 359/359；v1/v2 已知向量与脏正文向量逐字节一致；详情页与核验 permalink 的浏览器本地复算均为“一致”，控制台无错误。
3. **实际网络收益明确**：`/logs` 与详情页 Lighthouse Script transfer 均由 290,420B 降至 154,178B，减少 136,242B；未使用 JS 分别减少 136,401B 与 95,112B。
4. **不能判为全面性能无回归**：`/logs` 桌面四轮均出现 LCP≈3.58s、CLS≈0.9126。trace 显示请求期 PPR 骨架（682px）被真实内容（869px）替换，并伴随滚动条宽度变化；该问题需单独立项，不能归入本次 crypto 拆分顺手修复。
5. **字体预算未改善**：首页与详情页实际字体传输仍约 1.12MB，超出 V4 的 120KB 候选预算；本轮按约束未动字体。

## 二、源码改动与边界

| 文件 | 改动 |
|---|---|
| `src/lib/canonical-hash.ts` | 移除 `node:crypto`、`content-hash.ts` 与 v1/v2 计算函数；只保留规范化、拼接口径、形态校验和规则文案 |
| `src/lib/canonical-hash-server.ts` | 新增；承接 `computeContentHashV1/V2`、`node:crypto` 与 v1 冻结实现委托 |
| `src/lib/publish.ts` | 仅切换 `computeContentHashV2` 导入源 |
| `tests/canonical-hash.test.ts`、`tests/verify-recompute.test.ts` | 仅拆分计算函数与纯函数导入，断言和向量未改 |
| `tools/软著材料生成.mjs` | `BANDS` ② 段登记新文件；HTML 未重出 |
| `src/components/trace/VerifyPanel.tsx` | **无改动** |

边界核验：

- 22 个 `"use client"` 文件中，实际 import/require 语句对 `canonical-hash-server` 或 `node:crypto` 的命中数为 0。
- `src/` 中 `canonical-hash-server` 的运行时导入只有 `src/lib/publish.ts`；另有两条测试导入。
- `.next/static` 的 25 个 JS 文件与 57 个 client reference manifest 中，`canonical-hash-server`、`node:crypto`、`crypto-browserify` 命中数均为 0。
- 未新增 `server-only` 或 `'use server'`，未修改依赖与 lockfile。

## 三、构建产物对比

### 3.1 路由首屏 JS

| 路由 | 基线 raw | 优化后 raw | 差值 |
|---|---:|---:|---:|
| `/` | 484,009 | 484,009 | 0 |
| `/logs` | 480,395 | 480,395 | 0 |
| `/projects`、`/tags` | 480,395 | 480,395 | 0 |
| `/u/[handle]/logs/[slug]` | 940,783 | 490,033 | **-450,750** |
| `/verify` | 480,395 | 480,395 | 0 |
| `/verify/[hash]` | 934,134 | 483,498 | **-450,636** |

说明：

- 被删除的 crypto chunk 本身为 **453,739B raw / 136,391B gzip**。
- 拆分后 VerifyPanel 与详情专用代码形成新的小 chunk，因此路由净减值略小于 chunk 原值。
- `/logs` 的 diagnostics 首屏集合两版均为 480,395B；历史基线中它通过预取实际加载了详情 crypto chunk，本轮收益以 Lighthouse 实际 Script transfer 为准。

### 3.2 客户端产物扫描

| 检查项 | 结果 |
|---|---|
| `crypto-browserify` 静态 chunk | 0 |
| `node:crypto` 客户端 manifest | 0 |
| `canonical-hash-server` 客户端 manifest | 0 |
| 客户端 import/require 越界 | 0 |

## 四、哈希与功能回归

### 4.1 摘要向量

| 向量 | 基线 | 优化后 |
|---|---|---|
| v1 clean | `a0197426d22d51d17a07c7e7546fd548cce8cde5b180870ba5b8e4af5dcca2f5` | 相同 |
| v2 clean | `a0197426d22d51d17a07c7e7546fd548cce8cde5b180870ba5b8e4af5dcca2f5` | 相同 |
| v2 dirty | `93dcac0edebb987ed4627a150979ca09b6bf022183424eb2e652189f02c456ab` | 相同 |

规范化结果仍为：

```text
构建耗时上涨。\r\n行尾空白   \n零宽​‌‍﻿字符
→ 构建耗时上涨。\n行尾空白\n零宽字符
```

### 4.2 门禁

| 命令 | 结果 |
|---|---|
| `npx tsc --noEmit` | 通过，无输出 |
| `npm run lint` | 通过，无 error/warning |
| `node --test tests/content-hash.test.ts tests/canonical-hash.test.ts tests/verify-recompute.test.ts` | 20/20 |
| `npm test` | 359/359 |
| `npm run build` | 成功；TypeScript 通过；54/54 静态页生成 |
| VerifyPanel 浏览器冒烟 | 详情页与 `/verify/[hash]` 均“一致”；console/page error 0 |

测试运行仍有既存 `MODULE_TYPELESS_PACKAGE_JSON` 警告，不影响通过；未为消除它修改 `package.json`。

## 五、Lighthouse 量测口径

- Lighthouse 13.6.0，Chromium 159。
- 桌面：1350×940，DPR 1；移动：412×823，DPR 1.75。
- 模拟 Slow-4G：RTT 150ms、下行 1.4746Mbps、上行 675Kbps；CPU 4×。
- 类别：performance、accessibility、best-practices；PWA 关闭。
- 五个公开 HTML：`/`、`/logs`、`/projects`、`/tags`、`/u/zhanglei/logs/archive-itself-as-first-entry`。
- 每个页面桌面/移动各两轮；为排除冷启动毛刺追加第二轮完整批次，最终取 **4 轮中位数**，共 40 份有效报告。
- 历史基线为 2026-11-24 同配置生产实测的两轮中位数；本轮未重建基线 commit，跨时段环境噪声仍可能存在。

## 六、性能指标前后对比

以下均为中位数；INP 为 Lighthouse 自动审计估值，本轮没有真实用户交互，不作 V4 验收门槛。

| 页面 | 档位 | Perf | LCP ms | CLS | INP ms | TBT ms |
|---|---|---:|---:|---:|---:|---:|
| `/` | 桌面 | 97.5→97.5 | 766→941 | 0→0 | 3,279→3,308 | 103.0→67.3 |
| `/` | 移动 | 99.5→99.0 | 739→639 | 0→0 | 3,259→3,229 | 91.0→97.5 |
| `/logs` | 桌面 | 87.0→40.5 | 1,533→3,575 | 0→**0.9126** | 3,486→3,586 | 110.0→249.9 |
| `/logs` | 移动 | 85.5→87.5 | **3,493→3,510** | 0→0 | 3,501→3,517 | 259.0→194.3 |
| `/projects` | 桌面 | 94.0→97.5 | 755→800 | 0→0 | 3,382→3,268 | 180.0→76.2 |
| `/projects` | 移动 | 98.0→99.5 | 734→838 | 0→0 | 3,323→3,251 | 167.0→87.8 |
| `/tags` | 桌面 | 96.0→99.0 | 642→761 | 0→0 | 3,474→3,224 | 134.0→74.5 |
| `/tags` | 移动 | 100.0→99.5 | 763→942 | 0→0 | 3,227→3,321 | 72.0→94.3 |
| 日志详情 | 桌面 | 78.0→86.0 | 891→947 | 0.0045→0.0045 | 3,889→3,625 | 474.0→255.5 |
| 日志详情 | 移动 | 87.0→98.5 | 836→975 | 0.0042→0.0042 | 3,911→3,436 | 536.0→136.7 |

### 资源传输对比

| 页面 | 档位 | JS transfer B | CSS transfer B | 字体 transfer B | 未使用 JS B |
|---|---|---:|---:|---:|---:|
| `/` | 桌面 | 150,068→150,068 | 80,062→80,062 | 1,119,297→1,119,297 | 29,422→29,422 |
| `/` | 移动 | 150,068→150,068 | 80,062→80,062 | 1,119,297→1,119,297 | 29,422→29,422 |
| `/logs` | 桌面 | **290,420→154,178** | 80,062→80,062 | 90,098→90,098 | **165,539→29,138** |
| `/logs` | 移动 | **290,420→154,178** | 80,062→80,062 | 90,098→90,098 | **165,539→29,138** |
| `/projects` | 桌面 | 150,068→150,068 | 80,062→80,062 | 90,098→90,098 | 29,422→29,623 |
| `/projects` | 移动 | 150,068→150,068 | 80,062→80,062 | 90,098→90,098 | 29,422→29,623 |
| `/tags` | 桌面 | 150,068→150,068 | 80,062→80,062 | 90,098→90,098 | 29,422→29,623 |
| `/tags` | 移动 | 150,068→150,068 | 80,062→80,062 | 90,098→90,098 | 29,422→29,623 |
| 日志详情 | 桌面 | **290,420→154,178** | 80,062→80,062 | 1,131,861→1,131,861 | **122,116→27,004** |
| 日志详情 | 移动 | **290,420→154,178** | 80,062→80,062 | 1,131,861→1,131,861 | **122,116→27,004** |

## 七、异常归因：`/logs` 桌面 CLS/LCP 回归

四轮优化后桌面 `/logs` 均复现：

- LCP：3,479.5–3,662.0ms；
- CLS：0.9125500039843812；
- Perf：37–49。

Lighthouse trace 的唯一 `LayoutShift` 事件显示：

- `main#main` 由 `x=75, y=71, width=1200, height=682` 变为 `x=68, y=71, width=1200, height=869`；
- 页脚旧矩形位于 `y=843, height=97`，新矩形为 `0×0`；
- 位移主要由 PPR 骨架（682px）替换为真实列表（869px）与滚动条出现共同造成。

判断：

- 这不是 `node:crypto` 在浏览器执行报错；VerifyPanel 冒烟与 console 扫描均通过。
- crypto 拆分让首屏更早可绘制，**可能暴露了原有 PPR 骨架替换时序问题**；没有同环境重建基线，不能把因果关系说成已证实。
- 该回归稳定复现，必须单独立项处理骨架高度、流式内容揭示或滚动条预留；本次不越权修改 UI/PPR。

## 八、预算判定与后续项

| 判据 | 结果 |
|---|---|
| v1/v2 摘要逐字节不变 | 通过 |
| 客户端去除 crypto-browserify | 通过 |
| `/logs` 首屏实际 JS 下降 | 通过，-136,242B transfer |
| LCP ≤2.0s | `/logs` 移动 3,510ms 未通过；桌面优化后 3,575ms 未通过；其余四页通过 |
| CLS ≤0.05 | `/logs` 桌面 0.9126 未通过；其余页面通过 |
| 字体 ≤120KB | 首页 1,119,297B、详情 1,131,861B，仍未通过 |
| 软著 HTML 重出 | 按裁定延后；`BANDS` 已登记新文件 |

后续独立事项：

1. `/logs` PPR 骨架替换导致的 CLS/LCP 回归。
2. 首页与详情页 Noto Serif SC 实际字体传输超预算。
3. 软著 HTML 重出、核对与单独提交。

## 九、清理记录

- 生产实例 3100 已停止。
- 40 份正式 Lighthouse HTML/JSON、4 份诊断复跑、1 份 trace 与临时脚本已清理；数值已提取至本报告。
- `.next` 保留，build ID 为 `uVOi8md7Ce8IG1YQtJWLT`，作为本次构建证据。
- `laity-postgres` 容器保留。
- 未提交、未推送；未生成或修改软著 HTML。

研发日志素材：P0 拆分后 crypto chunk 从客户端消失，详情与核验页首屏 JS 净减约 450KB，哈希 20/20 与浏览器复算均通过；但日志大厅桌面暴露 PPR 骨架替换位移，CLS 0.9126 稳定复现，需单独立项，不能掩盖为无回归。
