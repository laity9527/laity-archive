/**
 * 文件：tools/导入工程实践.mjs
 * 描述：把 docs/01-工程实践/ 的按日日志导入运行中的应用（Trace + Revision）。
 *       复用项目 SHA-256 v2 规范化口径（与 canonical-hash-server.ts 同公式），
 *       跳过 GitHub 锚定——gitSha 留 null 是项目设计的降级路径，后台可重试；
 *       外部系统动作按铁律由负责人本人执行。
 * 作者：张磊
 * 创建日期：2026-12-03
 * 用法：
 *   node tools/导入工程实践.mjs --dry-run   # 只预览映射，不写库
 *   node tools/导入工程实践.mjs --apply     # 下架旧实践 + 导入 24 篇 + 清理其他项目
 */
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const DOCS_DIR = "docs/01-工程实践";
const PROJECT_SLUG = "laity-archive";
const USER_HANDLE = "zhanglei";

// 与 src/lib/canonical-hash.ts 的 normalizeContent 同口径（v2）
const ZERO_WIDTH = /[\u200b\u200c\u200d\ufeff]/g;
function normalizeContent(input) {
  return input.replace(/\r\n?/g, "\n").replace(ZERO_WIDTH, "").replace(/[ \t]+$/gm, "");
}
function computeHashV2(title, before, after) {
  return createHash("sha256")
    .update(`${title}\n${normalizeContent(before)}\n${normalizeContent(after ?? "")}`, "utf8")
    .digest("hex");
}

const SECTIONS = ["当天目标", "涉及模块", "关键技术决策", "实现细节", "遇到的问题及解决方案", "验证结果或影响"];

function parseLog(file) {
  const raw = readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  const lines = raw.split(/\r?\n/);
  const titleLine = lines.find((l) => l.startsWith("# ")) ?? "";
  const title = titleLine.replace(/^#\s*\d{4}-\d{2}-\d{2}\s*工程实践[：:]\s*/, "").trim();
  const dateMatch = file.match(/(\d{4}-\d{2}-\d{2})/);
  const date = dateMatch ? dateMatch[1] : null;
  if (!title || !date) throw new Error(`无法解析标题或日期：${file}`);

  const positions = SECTIONS.map((name) => ({
    name,
    idx: lines.findIndex((l) => l.trim() === `## ${name}`),
  }));
  for (const p of positions) if (p.idx < 0) throw new Error(`缺少段落「${p.name}」：${file}`);
  const body = {};
  positions.forEach((p, i) => {
    const end = i + 1 < positions.length ? positions[i + 1].idx : lines.length;
    body[p.name] = lines.slice(p.idx + 1, end).join("\n").trim();
  });

  // BEFORE = 目标 + 模块 + 决策（问题背景与判断）
  const beforeContent = [
    `## 当天目标\n\n${body["当天目标"]}`,
    `## 涉及模块\n\n${body["涉及模块"]}`,
    `## 关键技术决策\n\n${body["关键技术决策"]}`,
  ].join("\n\n");
  // AFTER = 实现 + 问题解法 + 验证（落地与结果）
  const afterContent = [
    `## 实现细节\n\n${body["实现细节"]}`,
    `## 遇到的问题及解决方案\n\n${body["遇到的问题及解决方案"]}`,
    `## 验证结果或影响\n\n${body["验证结果或影响"]}`,
  ].join("\n\n");
  // lessonLearned 取验证结论里的要点句（前台 describeLog 用它做摘要）
  const verifyLines = body["验证结果或影响"]
    .split("\n")
    .map((l) => l.replace(/^[-*]\s*/, "").trim())
    .filter((l) => l && !l.startsWith("#"));
  const lessonLearned = verifyLines.slice(0, 2).join(" ").slice(0, 300);

  // slug：ASCII 小写短名，与库内既有格式一致（^[a-z0-9-]+$）；日期做后缀保证唯一可追溯
  const stem = file.split(/[\\/]/).pop().replace(/\.md$/, "").replace(/^\d{4}-\d{2}-\d{2}-/, "");
  const SLUG_MAP = {
    "五层防线定稿与Phase1到6骨架入库": "five-layer-defense-baseline",
    "OSS装依赖暴露的四类隐性缺口": "dependency-install-gaps",
    "上线基线补齐与材料窗口交给机器判": "launch-baseline-material-window",
    "真实入库与上传把两份未验证顶成bug": "unverified-is-unusable",
    "五份文档重写与D30四步令牌切换": "docs-rewrite-d30-token-switch",
    "全站中文化四批收尾与三个工具层硬坑": "chinese-localization-pitfalls",
    "多租户底座重构与路由大迁徙": "multi-tenant-route-migration",
    "GitHub提交自动同步引擎": "github-commit-sync",
    "DevOps自动部署全局搜索与AI接入": "devops-search-ai",
    "阅读目录进度条与两个隐蔽扫描漏洞": "reading-toc-scan-fixes",
    "后台PhaseC与AI帮写收口": "admin-phase-c-ai-writing",
    "V3重构落地与竞品评审分批收口": "v3-refactor-review",
    "V3点1写作闭环与发布安全三件套": "v31-writing-safety",
    "Series实体兼容迁移与E2E体系落地": "series-migration-e2e",
    "V5证据站基线落地与首批越界修复": "v5-evidence-baseline",
    "a11y二期收尾与性能错误边界量测": "a11y-phase2-perf-measure",
    "权限收口与客户端包体性能三刀": "permission-client-perf",
    "查询预算收敛与全局错误兜底": "query-budget-error-fallback",
    "表单硬校验十项风险收口": "form-validation-risks",
    "错误契约四项收口与表单风险文档化": "error-contract-closure",
    "文档治理四阶段启动与量测归档固化": "docs-governance-phases",
    "治理收口与CJK首屏字体子集落地": "cjk-font-subset",
    "前台配置化与术语统一为工程实践": "frontend-config-terminology",
    "V14官网成熟化与CI三处生产阻塞修复": "v14-site-maturity-ci-fixes",
  };
  const base = SLUG_MAP[stem];
  if (!base) throw new Error(`未配置 slug 映射：${stem}`);
  const slug = `${base}-${date.replace(/-/g, "")}`;

  // tags：取「涉及模块」每行的中文类别名（冒号前），它们是语义清晰的模块名；
  // 反引号里的文件路径、英文标识符属于噪声，不进标签。
  const moduleLines = body["涉及模块"].split("\n").map((l) => l.replace(/^[-*]\s*/, "").trim());
  const tagsFromModules = moduleLines
    .map((l) => l.split(/[：:]/)[0].replace(/[`*_#]/g, "").trim())
    .filter((s) => /[\u4e00-\u9fa5]/.test(s) && s.length >= 2 && s.length <= 12 && !/[\\/.(]/.test(s));
  const tags = Array.from(new Set(tagsFromModules)).slice(0, 5);

  const beforeDate = new Date(`${date}T09:00:00+08:00`);
  const afterDate = new Date(`${date}T18:00:00+08:00`);
  const publishedAt = new Date(`${date}T20:00:00+08:00`);

  return { title, slug, tags, beforeContent, afterContent, lessonLearned, beforeDate, afterDate, publishedAt, file };
}

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const dryRun = !apply;

const files = readdirSync(DOCS_DIR).filter((f) => /^\d{4}-\d{2}-\d{2}-.*\.md$/.test(f)).sort();
const logs = files.map((f) => parseLog(join(DOCS_DIR, f)));

console.log(`解析到 ${logs.length} 篇日志`);
for (const log of logs) {
  console.log(
    `${log.publishedAt.toISOString().slice(0, 10)} | ${log.slug} | ${log.tags.join("/")} | ` +
      `BEFORE ${log.beforeContent.length}字 / AFTER ${log.afterContent.length}字 | ` +
      `hash ${computeHashV2(log.title, log.beforeContent, log.afterContent).slice(0, 12)}`,
  );
}

if (dryRun) {
  console.log("\n[dry-run] 未写库。使用 --apply 执行。");
  process.exit(0);
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL 缺失");
const adapter = new PrismaPg({ connectionString });
const db = new PrismaClient({ adapter });

try {
  const user = await db.user.findFirst({ where: { handle: USER_HANDLE } });
  const project = await db.project.findFirst({ where: { slug: PROJECT_SLUG, userId: user?.id } });
  if (!user || !project) throw new Error(`找不到用户 ${USER_HANDLE} 或项目 ${PROJECT_SLUG}`);

  // 1) 下架本项目旧实践（版本行保留，符合"版本行永不删除"铁律）
  const oldPublished = await db.trace.findMany({
    where: { projectId: project.id, isPublished: true },
    select: { id: true },
  });
  if (oldPublished.length) {
    await db.trace.updateMany({
      where: { id: { in: oldPublished.map((r) => r.id) } },
      data: { isPublished: false, deletedAt: new Date() },
    });
  }
  console.log(`下架旧实践 ${oldPublished.length} 篇`);

  // 2) 逐篇 upsert + 复用发布口径（摘要 + 版本行），跳过外部 Git 锚定
  let created = 0;
  let skipped = 0;
  for (const log of logs) {
    const exists = await db.trace.findFirst({ where: { userId: user.id, slug: log.slug } });
    if (exists) {
      skipped++;
      continue;
    }
    const contentHash = computeHashV2(log.title, log.beforeContent, log.afterContent);
    const trace = await db.trace.create({
      data: {
        userId: user.id,
        projectId: project.id,
        title: log.title,
        slug: log.slug,
        tags: log.tags,
        beforeContent: log.beforeContent,
        afterContent: log.afterContent,
        lessonLearned: log.lessonLearned,
        beforeDate: log.beforeDate,
        afterDate: log.afterDate,
        publishedAt: log.publishedAt,
        isPublished: true,
        contentHash,
        hashVersion: 2,
        verdict: "PENDING",
      },
      select: { id: true },
    });
    await db.traceRevision.create({
      data: {
        traceId: trace.id,
        version: 1,
        title: log.title,
        beforeContent: log.beforeContent,
        afterContent: log.afterContent,
        tags: log.tags,
        contentHash,
        hashVersion: 2,
        publishedAt: log.publishedAt,
        verdictAtPublish: "PENDING",
      },
    });
    await db.trace.update({
      where: { id: trace.id },
      data: {
        currentRevId: (
          await db.traceRevision.findFirst({ where: { traceId: trace.id }, select: { id: true } })
        ).id,
        lastPublishedSnapshot: {
          title: log.title,
          beforeContent: log.beforeContent,
          afterContent: log.afterContent,
          lessonLearned: log.lessonLearned,
          tags: log.tags,
          series: null,
          contentHash,
          publishedAt: log.publishedAt.toISOString(),
        },
      },
    });
    created++;
  }
  console.log(`新建并发布 ${created} 篇，跳过已存在 ${skipped} 篇`);

  // 3) 清理其他项目及其草稿（无版本行，安全物理删）
  const others = await db.project.findMany({
    where: { userId: user.id, slug: { not: PROJECT_SLUG } },
    select: { id: true, slug: true },
  });
  for (const p of others) {
    const drafts = await db.trace.findMany({ where: { projectId: p.id }, select: { id: true } });
    for (const t of drafts) {
      // Prisma 委托字段名与物理列名不同：Revision.logId / PreviewToken.logId 带 @map("logId")，
      // TraceTopic / Media 用 traceId。这里按委托字段名写，避免 Unknown argument。
      await db.traceRevision.deleteMany({ where: { traceId: t.id } });
      await db.traceTopic.deleteMany({ where: { traceId: t.id } });
      await db.previewToken.deleteMany({ where: { logId: t.id } });
      await db.media.updateMany({ where: { traceId: t.id }, data: { traceId: null } });
      await db.trace.delete({ where: { id: t.id } });
    }
    await db.project.delete({ where: { id: p.id } });
    console.log(`清理其他项目 ${p.slug}（${drafts.length} 条草稿）`);
  }

  const counts = {
    projects: await db.project.count({ where: { userId: user.id } }),
    published: await db.trace.count({ where: { userId: user.id, isPublished: true } }),
    allTraces: await db.trace.count({ where: { userId: user.id } }),
  };
  console.log("最终：", JSON.stringify(counts));
} finally {
  await db.$disconnect();
}
