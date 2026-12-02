/**
 * 文件：src/lib/site-config-data.ts
 * 描述：站点配置的默认值、类型与纯校验逻辑。无 IO、无 Next/Prisma 依赖，供 DAL 与单测共用。
 * 作者：张磊
 * 创建日期：2026-12-01
 * 修改记录：
 * - 2026-12-01: 初始创建。后台可编辑的站点配置单源。默认值与 src/lib/site.ts 的同步基线一致；
 *               所有字段可空，DAL 读取时用本文件回填，允许管理员只改其中一部分。
 *               校验规则只在这里定义一次，后台 action 与测试共用，避免两处口径漂移。
 */

/** 单例配置行的固定主键 */
export const SITE_CONFIG_ID = "default";

/** 站点配置对外形态：必填项回填为默认值，可选项保持 string | null */
export type SiteConfigData = {
  siteName: string;
  siteDescription: string;
  brandMark: string;
  heroTitle: string;
  heroSubtitle: string;
  contactEmail: string | null;
  icp: string | null;
  policeIcp: string | null;
  authorName: string;
  authorTitle: string | null;
  authorBio: string | null;
  authorLocation: string | null;
  githubUrl: string | null;
  repoUrl: string | null;
};

/** 可编辑字段集合（与后台表单 name 一一对应） */
export const SITE_CONFIG_FIELDS = [
  "siteName",
  "siteDescription",
  "brandMark",
  "heroTitle",
  "heroSubtitle",
  "contactEmail",
  "icp",
  "policeIcp",
  "authorName",
  "authorTitle",
  "authorBio",
  "authorLocation",
  "githubUrl",
  "repoUrl",
] as const;

export type SiteConfigField = (typeof SITE_CONFIG_FIELDS)[number];

/** 数据库行的形态：所有字段可空 */
export type SiteConfigRow = { id: string } & {
  [K in SiteConfigField]: string | null;
};

/** 未建配置行或字段留空时的回退值——与 src/lib/site.ts 的同步基线逐字一致 */
export const DEFAULT_SITE_CONFIG: SiteConfigData = {
  siteName: "Laity 项目档案库",
  siteDescription:
    "厂牌官网与开发复盘档案：每个案例都记发布时间与正文 SHA-256 摘要，可核对内容是否被改动。",
  brandMark: "LAITY",
  heroTitle: "数字档案，记录每一次工程决策。",
  heroSubtitle:
    "收集项目作品与开发复盘，构建一份可信的数字履历；关键内容带 SHA-256 存证摘要，可逐字核对。",
  contactEmail: null,
  icp: null,
  policeIcp: null,
  authorName: "张磊",
  authorTitle: null,
  authorBio: null,
  authorLocation: null,
  githubUrl: null,
  repoUrl: null,
};

/** 必填字段的最大长度；超限即拒绝，不静默截断 */
const REQUIRED_LIMITS: Record<string, number> = {
  siteName: 60,
  siteDescription: 300,
  brandMark: 20,
  heroTitle: 120,
  heroSubtitle: 300,
  authorName: 40,
};

/** 可选字段的最大长度 */
const OPTIONAL_LIMITS: Record<string, number> = {
  contactEmail: 120,
  icp: 40,
  policeIcp: 40,
  authorTitle: 60,
  authorBio: 500,
  authorLocation: 60,
  githubUrl: 200,
  repoUrl: 200,
};

/** 字段的中文标签，错误消息复用，避免 action 里再写一份 */
export const FIELD_LABELS: Record<SiteConfigField, string> = {
  siteName: "站点名称",
  siteDescription: "站点描述",
  brandMark: "品牌字标",
  heroTitle: "首屏标题",
  heroSubtitle: "首屏副标题",
  contactEmail: "联系邮箱",
  icp: "ICP 备案号",
  policeIcp: "公安备案号",
  authorName: "作者显示名",
  authorTitle: "作者头衔",
  authorBio: "作者简介",
  authorLocation: "所在地",
  githubUrl: "GitHub 主页",
  repoUrl: "代码仓库",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GITHUB_RE = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/?$/;

export type ValidationResult =
  | { ok: true; data: SiteConfigData }
  | { ok: false; field: SiteConfigField; message: string };

/**
 * 把表单值收敛为配置对象。规则：
 * 1) 必填字段空白 → 拒绝（不留空卖给前台）；
 * 2) 可选字段空白 → 归一为 null（前台据此不渲染该行）；
 * 3) 邮箱/GitHub 链接做格式校验，防止后台写入 javascript: 之类的值；
 * 4) 所有值 trim 后保存，长度按 trim 后计算。
 */
export function validateSiteConfig(input: Record<string, unknown>): ValidationResult {
  const data: Record<string, string | null> = {};

  for (const field of SITE_CONFIG_FIELDS) {
    const raw = input[field];
    const value = typeof raw === "string" ? raw.trim() : "";
    const label = FIELD_LABELS[field];
    const isRequired = field in REQUIRED_LIMITS;
    const limit = isRequired
      ? REQUIRED_LIMITS[field]
      : OPTIONAL_LIMITS[field];

    if (isRequired && value.length === 0) {
      return { ok: false, field, message: `${label}不能为空。` };
    }
    if (value.length > limit) {
      return {
        ok: false,
        field,
        message: `${label}不能超过 ${limit} 字。`,
      };
    }

    if (!isRequired && value.length === 0) {
      data[field] = null;
      continue;
    }

    if (field === "contactEmail" && !EMAIL_RE.test(value)) {
      return { ok: false, field, message: "联系邮箱格式不正确。" };
    }
    if ((field === "githubUrl" || field === "repoUrl") && !GITHUB_RE.test(value)) {
      return {
        ok: false,
        field,
        message: `${label}必须是 https://github.com/用户 或 https://github.com/用户/仓库 形式的地址。`,
      };
    }

    data[field] = value;
  }

  return { ok: true, data: data as unknown as SiteConfigData };
}

/**
 * 数据库行 → 对外配置：可空字段用默认值回填。
 * 空字符串等同未配置（兼容手工改库或旧数据），但不会把必填项写成空。
 */
export function mergeSiteConfig(row: SiteConfigRow | null): SiteConfigData {
  if (!row) return { ...DEFAULT_SITE_CONFIG };

  const merged = { ...DEFAULT_SITE_CONFIG } as Record<string, string | null>;

  for (const field of SITE_CONFIG_FIELDS) {
    const value = row[field];
    if (typeof value === "string" && value.trim().length > 0) {
      merged[field] = value.trim();
    }
  }

  return merged as unknown as SiteConfigData;
}
