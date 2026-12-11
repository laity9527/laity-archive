# Laity 项目档案库

> 状态：现行
> 更新：2026-12-02

**一句话定位**：多租户的开发者数字档案库——用极简纸白排版展示成果，用 Before/After 工程实践承载复盘，发布时自动写入 SHA-256 内容摘要，并支持 GitHub 提交自动同步与 AI 辅助撰写。

数字档案，记录每一次工程决策。收集项目作品与开发复盘，构建一份可信的数字履历。

当前形态：**V2.2 多租户 + V3/V3.1 阅读与写作升级 + V4 P1–P3 + V5 判断轨迹证据站 + V6/V8 官网视觉升级 + V7/V9 前台配置化**（GitHub OAuth 一键登录，白名单单管理员准入；无自建注册、无 UGC；含 GitHub 提交自动同步、AI 辅助生成、系列/快照/反向引用、Markdown 导入与 RSS 订阅；V5 已落权限、Media、Lead/Service/FAQ、global-error 与错误契约收口；V6/V8 完成首页卡片化、日志页层级增强、站内搜索结构化数据与外观可视化编辑；V7/V9 实现菜单、区块、页脚与主题色后台可控，并把内容实体统一为「工程实践」、问答与联系提升为一级菜单）。现行事实见 [docs/现状说明书.md](docs/现状说明书.md)，文档地图见 [docs/README.md](docs/README.md)。

## 当前状态快照（2026-12-02）

| 维度 | 状态 |
|---|---|
| 阶段进度 | **V2.2 多租户 + V3 界面/后台升级 + V3.1 写作闭环 + V4 P1–P3 + V5 分阶段实施 + V6/V8 官网视觉升级 + V7/V9 前台配置化**：多租户、GitHub 同步、AI 辅助、搜索/导出/标签/RSS 已上线；V5 已完成权限收口 P1–P5、Media 全链路归属、共享资源准入、FORM-RISK-01～10 与 ERR-RISK-01～04；Phase 5 CJK 首屏子集已入库（86,476B + 系统宋体回退）；V6/V8 完成首页卡片化、日志页层级增强与外观可视化编辑；V7/V9 实现前台菜单/区块/页脚/主题色后台可控，内容实体统一为「工程实践」、问答与联系为一级菜单；剩余为外部前置项与按触发条件启动的 backlog |
| 回归测试 | `npm test` **585 条全绿**（Node 自带 test runner，2026-12-11 实测）；`npm run test:e2e` **38 通过 / 2 跳过**（Playwright + Chromium，已纳入 CI；本机同口径实测） |
| 四道门禁 | `npm run lint` / `npx tsc --noEmit` / `npm run build` / `npm test` 全 0；CI 同序代跑 |
| 数据实况 | 生产环境已接入 GitHub 登录与白名单准入，作者资源按 `userId` 隔离；共享实体仅白名单管理员可管理；第一条真实数据为本项目自身 |
| 数据库迁移 | 本地已应用 **21 条迁移**（某次本地热更新曾使 `add_about_body` 缺记录，已按已应用标记修复），最近五条：`site_config`、`add_site_appearance`、`add_account_auth`、`add_ai_settings`、`add_about_body`；服务器随部署执行 `prisma migrate deploy` |
| 依赖审计 | 2026-11-17 经批准升级 `next@16.4.6`、eslint 链与 **Prisma 7.10.1（含 `@prisma/adapter-pg`）** 后复查：**0 漏洞**（moderate/high 均清零） |
| 自动化交付 | 已接入 **GitHub Actions 自动部署**：push 到 `main` 且门禁通过后，自动 SSH 至服务器备份、构建、迁移与健康校验 |
| 文档体系 | 现行事实为 `docs/现状说明书.md`；V5 为当前实施方案；旧 SPEC / DESIGN / ISSUES 已封存到 `docs/archive/2026-11-16-旧编号体系/`（仅查历史，不作实现依据） |

## 技术栈

Next.js 16.4.6（App Router + RSC + PPR）· TypeScript 5.9.3 · Tailwind CSS 4.3.3 · Prisma 7.10.1（`@prisma/adapter-pg` 驱动适配器）· PostgreSQL 16（Docker）· next-auth 4.24.15（**GitHub OAuth 一键登录**）· 阿里云 OSS（图片外链）· 阿里通义千问 / DeepSeek（OpenAI 兼容协议）· typescript-eslint 8.73.0（开发期）

版本均为**实测值且属锁定项**，不建议升级、不可替换；写 Next.js 代码前必须先读 `node_modules/next/dist/docs/` 对应指南。

## 环境要求

- Node.js ≥ v22（本机实测 Node v24.13.0 + npm 11.6.2）
- Docker Desktop + 本地 PostgreSQL 16 容器（库名 `laity`）
- 端口：应用 3000、数据库 5432
- 包管理固定 npm（禁 pnpm / yarn / bun）
- 真实 `.env` / `.env.production` 由负责人本人填写与维护；模板见 `.env.example` 与 `.env.production.example`（**新增了 `AI_API_KEY`、`ENCRYPTION_KEY` 等必填项**）

## 快速开始

```bash
npm ci                        # 用锁文件原样安装
docker compose up -d          # 启动本地 PostgreSQL 16
npx prisma migrate dev        # 建表
npx prisma db seed            # 本地种子数据
npm run dev                   # http://localhost:3000
```

后台入口 `http://localhost:3000/admin`，未登录会跳自建登录页 `/login`，点 **「使用 GitHub 登录」** 完成 OAuth 授权。

> Windows + Git Bash 三个已踩过的坑见 [AGENTS.md](AGENTS.md)「已知坑速查」：
> MSYS 会改写容器内路径、Node 眼里的 `/tmp` 不是 Git Bash 的那个、管道尾接 `| head` 会让退出码变假红。

## 自动化流水线与发版门禁

四条本地门禁全 0 才算可发版：
```bash
npm run lint && npx tsc --noEmit && npm run build && npm test
```

GitHub Actions 包含两条工作流：
1. **`ci.yml`（发版门禁）**：每次 push 与 PR 时运行，含一次性 Postgres、E2E（Chromium）与软著材料两步自检。
2. **`deploy.yml`（生产部署）**：当 `ci.yml` 在 `main` 分支通过后自动触发。通过 SSH 连接服务器，执行 `pg_dump` 备份 → 构建 app/migrate 两个镜像 → `migrate deploy` → 重启服务 → 轮询 `/api/health`。健康失败自动回滚上一版镜像。Docker 构建阶段不查库，数据库在切换前由迁移服务单独处理。

**上线前置（服务器侧，由负责人确认）**：`.env.production` 按模板填满（数据库强口令、GitHub OAuth 两键、后台白名单、`ENCRYPTION_KEY`、`AI_API_KEY`、OSS 四键、`LEADS_IP_SALT`、`SITE_ICP`）；`deploy/certs/laity.crt` 与 `laity.key` 就位；生产容器不得注入 `STUDIO_TEST_LOGIN`；本地提交由负责人执行 `git push origin main` 后自动部署。

`npm test` 覆盖纯逻辑：摘要口径、对象名断言、敏感信息扫描、开源许可、Token 加密、Prompt 解析、同步过滤、系列进度、快照解析、内链切分与归档分组等。

## 文档导读（新开发者按这个顺序读）

| 顺序 | 文件 | 角色 | 读它解决什么问题 |
|---|---|---|---|
| 0 | **本文件 README.md** | 项目入口 | 这是什么、做到哪了、怎么跑起来 |
| 1 | [AGENTS.md](AGENTS.md) | **事实基座（每次开工必读）** | 技术栈锁定、视觉铁律、环境变量总表、常见变更操作手册、已知坑速查 |
| 2 | [docs/README.md](docs/README.md) | **文档地图** | 哪份文档该看、哪份已作废、新文档怎么写 |
| 3 | [docs/现状说明书.md](docs/现状说明书.md) | **现行事实** | 系统是什么、数据与口径、页面与路由、工程与运维；除 AGENTS 外只看这一份 |
| 4 | [docs/05-重构方案/重构方案V5-判断轨迹证据站-2026-11-18.md](docs/05-重构方案/重构方案V5-判断轨迹证据站-2026-11-18.md) | **当前实施方案** | 判断轨迹证据站要做什么、分哪些 Phase、如何验收 |
| 5 | [docs/05-重构方案/重构方案V4-完整版-2026-11-17.md](docs/05-重构方案/重构方案V4-完整版-2026-11-17.md) | 已实施执行稿 | V4 已交付范围、验收记录与历史目标口径 |
| 6 | [docs/05-重构方案/重构方案V3-总览.md](docs/05-重构方案/重构方案V3-总览.md) | 已交付底稿 | V3 为什么这样改、B0–B5 进度、裁定的取舍（含附录 A/B/C） |
| 7 | [docs/06-阶段性归档/](docs/06-阶段性归档/) | 阶段验收与技术债 | 各阶段验收材料、技术债排期与闭环证据 |
| 8 | [docs/archive/README.md](docs/archive/README.md) | 封存边界 | 旧 SPEC / DESIGN / ISSUES、历史原型、量测报告与未采纳探索稿，仅用于查历史，不作实现依据 |

冲突判定顺序：**代码与运行时实测 > AGENTS.md > docs/现状说明书.md > 重构方案 V5 > 已实施的 V4 > 已交付的 V3 > 封存文档**；README 只作入口，发现冲突一律回报。

## 项目结构

```text
laity-archive/
├── AGENTS.md              # 事实基座
├── README.md              # 项目入口
├── .github/workflows/     # ci.yml (门禁) + deploy.yml (自动部署)
├── deploy/                # nginx 配置与证书挂载位
├── docs/                  # 文档地图、现状说明书、重构方案、产品评审、研发案例、测试记录、软著材料、归档
├── prisma/                # schema.prisma、migrations/、seed.ts
├── src/
│   ├── app/               # 页面路由 (App Router) + api
│   ├── components/        # 核心组件（导航、时间轴、编辑器、分享等）
│   └── lib/               # 数据访问层与纯函数（哈希、鉴权、系列、快照、内链）
├── tests/                 # node --test 用例
└── tools/                 # 软著材料生成器
```

## 常见任务

- **改数据模型**：只改 `prisma/schema.prisma` → `npx prisma migrate dev --name <意图>` → 同步查询层。
- **发布案例**：后台写 BEFORE / AFTER → 点击「保存并发布」，系统按 D5 口径盖 SHA-256 印章；发布时会保存一份“上次发布快照”，编辑页可回看与对比。
- **系列与内链**：编辑页填“系列”（可空，带已有系列联想）；正文写 `[[slug]]` 即生成内链，目标页显示“被引用”；系列页为 `/u/<handle>/series`。
- **公开预览**：编辑页点“生成 24 小时预览链接”，把 `/preview/<token>` 发给未登录读者；可随时“撤销全部”。
- **GitHub 同步与 AI**：后台点击 `[ 从 GitHub 同步 ]` 拉取提交；在编辑页点 `[ AI 帮我写 ]` 调用通义千问自动生成复盘。
- **重出软著材料**：`node tools/软著材料生成.mjs`（窗口容量按整页折算，不要绕过 `assertWindowFit()`）。
- **改公开 API 契约**：只改 `docs/contracts/openapi.yaml`，并与路由实现、错误码文案同批更新。
- **生产部署**：本地 `git push origin main` 即可，GitHub Actions 会自动接管后续流程（需在仓库 Secrets 配置好服务器 SSH 凭据）。

## 工作方式

所有开发遵循五层防线：**事实基座 → 规格锁定 → 阶段闭环 → 验收门禁 → 过程存证**。
一次只做一个 Phase，验收通过才进下一个；范围外问题记入 `docs/06-产品评审/` 或 `docs/现状说明书.md` 的变更记录，先不动手；没执行的测试一律标"未验证"。
