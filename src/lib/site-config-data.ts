/**
 * 文件：src/lib/site-config-data.ts
 * 描述：站点配置的默认值、类型与纯校验逻辑。无 IO、无 Next/Prisma 依赖，供 DAL 与单测共用。
 * 作者：张磊
 * 创建日期：2026-12-01
 * 修改记录：
 * - 2026-12-01: 初始创建。后台可编辑的站点配置单源。默认值与 src/lib/site.ts 的同步基线一致；
 *               所有字段可空，DAL 读取时用本文件回填，允许管理员只改其中一部分。
 *               校验规则只在这里定义一次，后台 action 与测试共用，避免两处口径漂移。
 * - 2026-12-02: V7 前台全可控——新增 Appearance 外观配置（导航/首页区块/快捷索引/页脚/
 *               强调色/公告），独立存 SiteConfig.appearance JSON 列。纯函数解析与校验集中在
 *               本文件，原有 14 字段与 SiteConfigData 基线一字未动（只在末尾追加可选字段）。
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-02: V12 指标条标签入配置——metricLabels 三项可改，空值/超长回落默认，兼容旧 JSON。
 * - 2026-12-02: V13 指标标签内部键 cases → practices（与「工程实践」术语一致）；旧 JSON 的 cases 仍可读取。
 * - 2026-12-03: 站点默认文案与新导入的 24 篇工程实践对齐——站点描述与首屏副标题改为
 *               「按日工程实践 / SHA-256 可核对」口径，去掉旧的"开发履历"措辞；与 SiteConfig 库内值同源。
 * - 2026-12-10: 品牌区可配置——AppearanceData 新增 brand（logoUrl/name/subtitle），
 *               支持后台上传 logo 图片并自定义两行名称；旧 JSON 无 brand 时回落默认字标，结构与缓存契约未动。
 * - 2026-12-11: OPT-06 Hero CTA 主次收敛——heroActions 默认 3 项收为 2 项（浏览实践主 + 联系我们次），
 *               作品档案已在 quickIndex 中故下沉首屏；只改默认配置，渲染层与校验逻辑未动。
 * - 2026-12-11: 文案评测 C-03——heroSubtitle 末尾补受众一句「给需要可核对工程证据的独立开发者与团队」，
 *               主标题不动；与 DB 存量同改，主标题/CTA/校验逻辑未动。
 * - 2026-12-11: 文案核对——去掉写死的"24 篇/24 天"（实测已 29 条，与首页指标条自相矛盾）；
 *               siteDescription 与 heroSubtitle 改为不依赖计数的表述，与 site.ts 默认值逐字同步，DB 同改。
 * - 2026-12-11: 关于页后台可编辑——新增 aboutBody（简介段落 JSON 数组）独立列，不进 SITE_CONFIG_FIELDS
 *               白名单；DEFAULT_ABOUT_PARAGRAPHS + parse/serialize 纯函数集中在此，含 {{authorName}} /
 *               {{digestClause}} 占位符以保留单源；mergeSiteConfig 空值或坏 JSON 回落默认正文。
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
  /** 关于页简介正文段落：DB 里没有或解析失败时回落 DEFAULT_ABOUT_PARAGRAPHS */
  aboutBody: string[];
  /** V7 外观配置：DB 里没有或解析失败时回落 DEFAULT_APPEARANCE */
  appearance: AppearanceData;
};

/* ─────────────── V7 前台外观配置（导航 / 区块 / 页脚 / 主题） ─────────────── */

/** 导航项：label 展示名、href 站内路径、visible 是否在前台渲染 */
export type NavItem = { label: string; href: string; visible: boolean };
/** 首页行动按钮：主按钮（primary）决定实心/描边样式 */
export type HeroAction = NavItem & { primary: boolean };
/** 首页区块开关：visible=false 时不渲染该区块，title 可改 */
export type SectionToggle = { visible: boolean; title: string };
/** 页脚分组 */
export type FooterGroup = { title: string; links: NavItem[] };
/** 索引页页头文案 */
export type PageIntro = { eyebrow: string; title: string; lede: string };
/**
 * 导航品牌区：可上传的 logo 图片 URL + 可自定义的两行名称。
 * logoUrl 留空时回落到首字母字标方块；name/subtitle 留空回落默认字标。
 */
export type BrandData = { logoUrl: string; name: string; subtitle: string };

/** 外观配置结构版本；旧 JSON 读取时一次性升级到 2，不依赖手工迁移数据库 */
export const APPEARANCE_VERSION = 3;

export type AppearanceData = {
  /** 结构版本，3 = 工程实践 + 常见问题/联系一级菜单（默认顺序） */
  schemaVersion?: number;
  /** 顶部主导航（顺序即渲染顺序） */
  nav: NavItem[];
  /** 首页行动按钮 */
  heroActions: HeroAction[];
  /** 首页快捷索引：note 为副标题 */
  quickIndex: Array<{ label: string; note: string; href: string; visible: boolean }>;
  /** 首页区块显隐与标题 */
  sections: {
    latest: SectionToggle;
    services: SectionToggle;
    faq: SectionToggle;
    lead: SectionToggle;
    /** 数据指标条是否显示 */
    metrics: { visible: boolean };
  };
  /** 首页指标条三项标签（数值取真实数据，标签可改；practices 旧键名为 cases） */
  metricLabels: { practices: string; projects: string; topics: string };
  /** 页脚链接分组 */
  footer: FooterGroup[];
  /** 各索引页页头文案（实践大厅有 DOM 基线，不在此列） */
  pageIntros: {
    projects: PageIntro;
    services: PageIntro;
    faq: PageIntro;
    about: PageIntro;
    lead: PageIntro;
  };
  /** 强调色（#rrggbb），留空回落默认 */
  accentColor: string;
  /** 顶部公告条文案，留空不渲染 */
  announcement: string;
  /** 品牌区：可上传 logo 图片 + 可自定义两行名称 */
  brand: BrandData;
};

/** 未配置或解析失败时的外观基线——与当前前台硬编码值一致 */
export const DEFAULT_APPEARANCE: AppearanceData = {
  schemaVersion: APPEARANCE_VERSION,
  nav: [
    { label: "首页", href: "/", visible: true },
    { label: "作品", href: "/projects", visible: true },
    { label: "实践", href: "/logs", visible: true },
    { label: "服务", href: "/services", visible: true },
    { label: "常见问题", href: "/faq", visible: true },
    { label: "联系", href: "/lead", visible: true },
    { label: "归档", href: "/archive", visible: true },
    { label: "标签", href: "/tags", visible: true },
    { label: "关于", href: "/about", visible: true },
  ],
  heroActions: [
    { label: "浏览实践", href: "/logs", visible: true, primary: true },
    { label: "联系我们", href: "/lead", visible: true, primary: false },
  ],
  quickIndex: [
    { label: "工程实践", note: "Before → After 的判断与验证", href: "/logs", visible: true },
    { label: "作品档案", note: "按项目聚合的档案入口", href: "/projects", visible: true },
    { label: "常见问题", note: "集中回答协作与存证疑问", href: "/faq", visible: true },
    { label: "联系我们", note: "留下需求，我尽快回复", href: "/lead", visible: true },
  ],
  sections: {
    latest: { visible: true, title: "最近更新" },
    services: { visible: true, title: "服务" },
    faq: { visible: true, title: "常见问题" },
    lead: { visible: true, title: "联系我们" },
    metrics: { visible: true },
  },
  metricLabels: { practices: "工程实践", projects: "项目档案", topics: "主题" },
  footer: [
    {
      title: "浏览",
      links: [
        { label: "作品档案", href: "/projects", visible: true },
        { label: "工程实践", href: "/logs", visible: true },
        { label: "归档索引", href: "/archive", visible: true },
        { label: "标签主题", href: "/tags", visible: true },
        { label: "关于站主", href: "/about", visible: true },
      ],
    },
    {
      title: "资料与联系",
      links: [
        { label: "常见问题", href: "/faq", visible: true },
        { label: "联系我们", href: "/lead", visible: true },
        { label: "隐私说明", href: "/privacy", visible: true },
        { label: "开源许可", href: "/licenses", visible: true },
        { label: "RSS 订阅", href: "/feed.xml", visible: true },
      ],
    },
  ],
  pageIntros: {
    projects: { eyebrow: "ARCHIVE", title: "作品档案", lede: "按项目聚合的工程档案——从客户委托到自主产品，每个项目都留下可追溯的决策记录。" },
    services: { eyebrow: "SERVICES", title: "服务", lede: "把工程方法沉淀成可交付的服务，先界定范围，再谈结果。" },
    faq: { eyebrow: "FAQ", title: "常见问题", lede: "关于档案库、证据链与协作方式的集中回答。" },
    about: { eyebrow: "ABOUT", title: "关于", lede: "记录方法、工具与判断，让每次工程决策都有据可查。" },
    lead: { eyebrow: "CONTACT", title: "联系我们", lede: "留下你的需求与联系方式，我会尽快回复。" },
  },
  accentColor: "#7a5a3a",
  announcement: "",
  brand: { logoUrl: "", name: "LAITY", subtitle: "项目档案库" },
};

/** 旧库里残留的术语口语 → 现行展示名；只改可见文案，不改 href 或路由 */
const LEGACY_TERM_REPLACEMENTS: Array<[RegExp, string]> = [
  [/每个案例/g, "每条实践"],
  [/案例/g, "实践"],
  [/开发日志/g, "工程实践"],
  [/问答/g, "常见问题"],
];
function upgradeLegacyTerms(value: string): string {
  return LEGACY_TERM_REPLACEMENTS.reduce(
    (text, [from, to]) => text.replace(from, to),
    value,
  );
}

/** 旧配置里的展示名 → 现行展示名；只改可见文案，不改 href */
function upgradeLabel(label: string): string {
  const map: Record<string, string> = {
    "问答": "常见问题",
    "FAQ": "常见问题",
    "合作线索": "联系我们",
    "案例": "实践",
    "能力案例": "工程实践",
    "浏览案例": "浏览实践",
    "全部案例": "全部实践",
  };
  return map[label] ?? label;
}

/** 确保一级菜单含指定入口；旧配置缺项时插到锚点前，已存在时只升级文案 */
function ensureNavItem(items: NavItem[], href: string, label: string, beforeHref?: string): NavItem[] {
  const found = items.find((item) => item.href === href);
  if (found) {
    return items.map((item) => (item.href === href ? { ...item, label: upgradeLabel(item.label) } : item));
  }
  const item: NavItem = { label, href, visible: true };
  const at = beforeHref ? items.findIndex((entry) => entry.href === beforeHref) : -1;
  return at < 0 ? [...items, item] : [...items.slice(0, at), item, ...items.slice(at)];
}

/** 按默认栏目顺序重排，未列入默认顺序的自定义项留在末尾 */
function orderNav(items: NavItem[]): NavItem[] {
  const order = DEFAULT_APPEARANCE.nav.map((item) => item.href);
  const rank = (href: string) => {
    const at = order.indexOf(href);
    return at < 0 ? order.length : at;
  };
  return [...items].sort((a, b) => rank(a.href) - rank(b.href));
}

/** 一次性把旧外观 JSON 升级到 V9：术语统一 + 常见问题/联系进菜单并恢复默认顺序 */
function upgradeAppearance(data: AppearanceData): AppearanceData {
  const renameLinks = <T extends { label: string }>(items: T[]): T[] =>
    items.map((item) => ({ ...item, label: upgradeLabel(item.label) }));
  const heroActions = renameLinks(data.heroActions);
  if (!heroActions.some((item) => item.href === "/lead")) {
    const contact = DEFAULT_APPEARANCE.heroActions.find((item) => item.href === "/lead");
    if (contact) heroActions.splice(1, 0, { ...contact });
  }
  const quickIndex = renameLinks(data.quickIndex);
  for (const href of ["/faq", "/lead"]) {
    if (!quickIndex.some((item) => item.href === href)) {
      const entry = DEFAULT_APPEARANCE.quickIndex.find((item) => item.href === href);
      if (entry) quickIndex.push({ ...entry });
    }
  }
  const faqTitle = upgradeLabel(data.pageIntros.faq.title);
  const leadTitle = upgradeLabel(data.pageIntros.lead.title);
  return {
    ...data,
    schemaVersion: APPEARANCE_VERSION,
    nav: orderNav(ensureNavItem(ensureNavItem(renameLinks(data.nav), "/faq", "常见问题", "/archive"), "/lead", "联系", "/archive")),
    heroActions,
    quickIndex,
    sections: {
      ...data.sections,
      latest: { ...data.sections.latest, title: upgradeLabel(data.sections.latest.title) },
      services: { ...data.sections.services, title: upgradeLabel(data.sections.services.title) },
      faq: { ...data.sections.faq, title: faqTitle || data.sections.faq.title },
      lead: { ...data.sections.lead, title: leadTitle || data.sections.lead.title },
    },
    footer: data.footer.map((group) => ({ ...group, links: renameLinks(group.links) })),
    pageIntros: {
      ...data.pageIntros,
      faq: { ...data.pageIntros.faq, title: faqTitle || data.pageIntros.faq.title },
      lead: { ...data.pageIntros.lead, title: leadTitle || data.pageIntros.lead.title },
    },
  };
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const HREF_RE = /^\/(?:[A-Za-z0-9\-._~/?#[\]@!$&'()*+,;=%]|\/)*$/;
// 品牌 logo 只收站内路径或 https 直链（OSS 公共读 URL），拒绝 javascript:/data:/http: 与 // 协议相对外链
const LOGO_URL_RE = /^(?:https:\/\/[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]+|\/(?!\/)[A-Za-z0-9\-._~/?#[\]@!$&'()*+,;=%]*)$/;
const MAX_ITEMS = 12;
const MAX_LABEL = 24;
const MAX_HREF = 120;
const MAX_NOTE = 60;
const MAX_TITLE = 40;
const MAX_ANNOUNCEMENT = 160;
const MAX_METRIC_LABEL = 12;
const MAX_LOGO_URL = 300;
const MAX_BRAND_NAME = 24;
const MAX_BRAND_SUBTITLE = 24;

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function bool(value: unknown, fallback = true): boolean {
  if (typeof value === "boolean") return value;
  if (value === "1" || value === "true" || value === "on") return true;
  if (value === "0" || value === "false" || value === "off") return false;
  return fallback;
}

function clampList<T>(value: unknown, max: number): T[] {
  return Array.isArray(value) ? (value.slice(0, max) as T[]) : [];
}

/** 校验单个链接项：站点内路径、长度合法；非法项直接丢弃而非让坏数据进前台 */
function parseNavItem(raw: unknown): NavItem | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const label = str(item.label);
  const href = str(item.href);
  if (!label || label.length > MAX_LABEL || !HREF_RE.test(href) || href.length > MAX_HREF) {
    return null;
  }
  return { label, href, visible: bool(item.visible) };
}

function parseSection(raw: unknown, fallback: SectionToggle): SectionToggle {
  if (!raw || typeof raw !== "object") return fallback;
  const item = raw as Record<string, unknown>;
  const title = str(item.title, fallback.title).slice(0, MAX_TITLE);
  return { title: title || fallback.title, visible: bool(item.visible, fallback.visible) };
}

/** 校验品牌区：logoUrl 只收站内路径/https 直链且限长，name/subtitle 限长、留空回落默认 */
function parseBrand(raw: unknown): BrandData {
  const fallback = DEFAULT_APPEARANCE.brand;
  if (!raw || typeof raw !== "object") return { ...fallback };
  const item = raw as Record<string, unknown>;
  const logoUrl = str(item.logoUrl);
  return {
    logoUrl:
      logoUrl.length > 0 && logoUrl.length <= MAX_LOGO_URL && LOGO_URL_RE.test(logoUrl)
        ? logoUrl
        : "",
    name: str(item.name, fallback.name).slice(0, MAX_BRAND_NAME) || fallback.name,
    subtitle: str(item.subtitle, fallback.subtitle).slice(0, MAX_BRAND_SUBTITLE) || fallback.subtitle,
  };
}

/**
 * 把表单/DB 里的未知对象收敛为合法 AppearanceData。原则：
 * 1) 结构缺失走默认值；2) 单项非法丢弃；3) 列表超长截断；4) 强调色只收 #rrggbb。
 * 这样后台即使写入坏 JSON，前台也不会渲染出 javascript: 链接或错乱布局。
 */
export function validateAppearance(raw: unknown): AppearanceData {
  if (!raw || typeof raw !== "object") return structuredClone(DEFAULT_APPEARANCE);
  const input = raw as Record<string, unknown>;
  // 旧数据库里的完整 V7 JSON 没有版本字段，读时自动升级；局部测试数据不触发升级。
  const legacyComplete =
    input.schemaVersion !== APPEARANCE_VERSION &&
    Array.isArray(input.nav) &&
    Array.isArray(input.footer) &&
    !!input.pageIntros &&
    typeof input.pageIntros === "object";

  const nav = clampList<unknown>(input.nav, MAX_ITEMS)
    .map(parseNavItem)
    .filter((item): item is NavItem => item !== null);

  const heroActions = clampList<unknown>(input.heroActions, MAX_ITEMS)
    .map((raw) => {
      const item = parseNavItem(raw);
      if (!item) return null;
      const primary =
        raw && typeof raw === "object" && "primary" in raw
          ? bool((raw as Record<string, unknown>).primary, false)
          : false;
      return { ...item, primary };
    })
    .filter((item): item is HeroAction => item !== null);

  const quickIndex = clampList<unknown>(input.quickIndex, MAX_ITEMS)
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const e = entry as Record<string, unknown>;
      const label = str(e.label);
      const href = str(e.href);
      const note = str(e.note).slice(0, MAX_NOTE);
      if (!label || label.length > MAX_LABEL || !HREF_RE.test(href) || href.length > MAX_HREF) {
        return null;
      }
      return { label, href, note, visible: bool(e.visible) };
    })
    .filter((item): item is { label: string; note: string; href: string; visible: boolean } => item !== null);

  const sectionsRaw =
    input.sections && typeof input.sections === "object"
      ? (input.sections as Record<string, unknown>)
      : {};

  const footer = clampList<unknown>(input.footer, 4)
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const g = entry as Record<string, unknown>;
      const title = str(g.title).slice(0, MAX_TITLE);
      if (!title) return null;
      const links = clampList<unknown>(g.links, MAX_ITEMS)
        .map(parseNavItem)
        .filter((item): item is NavItem => item !== null);
      return { title, links };
    })
    .filter((item): item is FooterGroup => item !== null);

  const introsRaw =
    input.pageIntros && typeof input.pageIntros === "object"
      ? (input.pageIntros as Record<string, unknown>)
      : {};
  const parseIntro = (key: keyof AppearanceData["pageIntros"]): PageIntro => {
    const fallback = DEFAULT_APPEARANCE.pageIntros[key];
    const raw = introsRaw[key];
    if (!raw || typeof raw !== "object") return { ...fallback };
    const item = raw as Record<string, unknown>;
    return {
      eyebrow: str(item.eyebrow, fallback.eyebrow).slice(0, MAX_TITLE) || fallback.eyebrow,
      title: str(item.title, fallback.title).slice(0, MAX_TITLE) || fallback.title,
      lede: str(item.lede, fallback.lede).slice(0, 300) || fallback.lede,
    };
  };

  const metricRaw =
    input.metricLabels && typeof input.metricLabels === "object"
      ? (input.metricLabels as Record<string, unknown>)
      : {};
  const parseMetricLabel = (
    key: keyof AppearanceData["metricLabels"],
    legacyKey?: string,
  ): string => {
    const fallback = DEFAULT_APPEARANCE.metricLabels[key];
    // V13：优先读新键；旧 JSON 只有 cases 时仍可平滑升级，不丢管理员已改的标签。
    const rawValue = metricRaw[key] ?? (legacyKey ? metricRaw[legacyKey] : undefined);
    return str(rawValue, fallback).slice(0, MAX_METRIC_LABEL) || fallback;
  };
  const metricLabels = {
    practices: parseMetricLabel("practices", "cases"),
    projects: parseMetricLabel("projects"),
    topics: parseMetricLabel("topics"),
  };

  const color = str(input.accentColor, DEFAULT_APPEARANCE.accentColor);
  const announcement = str(input.announcement).slice(0, MAX_ANNOUNCEMENT);

  const result: AppearanceData = {
    schemaVersion: APPEARANCE_VERSION,
    nav: nav.length > 0 ? nav : structuredClone(DEFAULT_APPEARANCE.nav),
    heroActions:
      heroActions.length > 0 ? heroActions : structuredClone(DEFAULT_APPEARANCE.heroActions),
    quickIndex:
      quickIndex.length > 0 ? quickIndex : structuredClone(DEFAULT_APPEARANCE.quickIndex),
    sections: {
      latest: parseSection(sectionsRaw.latest, DEFAULT_APPEARANCE.sections.latest),
      services: parseSection(sectionsRaw.services, DEFAULT_APPEARANCE.sections.services),
      faq: parseSection(sectionsRaw.faq, DEFAULT_APPEARANCE.sections.faq),
      lead: parseSection(sectionsRaw.lead, DEFAULT_APPEARANCE.sections.lead),
      metrics: {
        visible: sectionsRaw.metrics && typeof sectionsRaw.metrics === "object"
          ? bool((sectionsRaw.metrics as Record<string, unknown>).visible)
          : true,
      },
    },
    metricLabels,
    footer: footer.length > 0 ? footer : structuredClone(DEFAULT_APPEARANCE.footer),
    pageIntros: {
      projects: parseIntro("projects"),
      services: parseIntro("services"),
      faq: parseIntro("faq"),
      about: parseIntro("about"),
      lead: parseIntro("lead"),
    },
    accentColor: HEX_COLOR_RE.test(color) ? color : DEFAULT_APPEARANCE.accentColor,
    announcement,
    brand: parseBrand(input.brand),
  };
  return legacyComplete ? upgradeAppearance(result) : result;
}

/** DB 里的 JSON 字符串 → AppearanceData；空值或坏 JSON 回落默认 */
export function parseAppearance(json: string | null | undefined): AppearanceData {
  if (!json) return structuredClone(DEFAULT_APPEARANCE);
  try {
    return validateAppearance(JSON.parse(json));
  } catch {
    return structuredClone(DEFAULT_APPEARANCE);
  }
}

/* ─────────────── 关于页简介正文（独立列，不进 SITE_CONFIG_FIELDS） ─────────────── */

/**
 * 关于页 4 段简介的默认正文，逐字取自 src/app/about/page.tsx 的已裁定版本。
 * 两段含模板占位符，渲染时由前台注入当前单源值，保持"作者名/摘要口径"不因编辑正文而漂移：
 * - {{authorName}} → config.authorName（后台"个人资料"可改）
 * - {{digestClause}} → evidence-constants.ts 的 ABOUT_DIGEST_CLAUSE（可核对口径单源）
 */
export const DEFAULT_ABOUT_PARAGRAPHS: readonly string[] = [
  "我是{{authorName}}，这个站的主人与唯一的作者：代码、文案、发布与运维都是我一个人。后台用 GitHub 账号登录，只有站主一个账号，没有第二位作者。",
  "这里不是博客，也不放教程。它记的是判断过程——每个工程实践都成对写着 BEFORE（当时怎么判断、为什么这样做）与 AFTER（做完之后验证成什么、哪里不对），{{digestClause}}",
  "档案里的第一条记录就是这个项目自己：laity-archive 连同它自己的实践都在库里，用同一套后台录入、同一个口径发布。之所以先把自己收进去，是因为一份讲不出真实过程的档案库，不值得别人引用。",
  "工作方式写在仓库根目录的约定里：技术栈锁定不做漂移、四道门禁全 0 才算能发版、范围外的问题记账不顺手改、凭据不进仓库也不进对话。这个站是这个工作方式的产物，也是它的证据。",
];

const ABOUT_BODY_MAX_PARAGRAPHS = 12;
const ABOUT_BODY_MAX_CHARS = 4000;

/**
 * 编辑框的纯文本（空行分段）→ 段落数组。null 表示非法：空正文、段数或总字数超限。
 * 只收敛格式，不改写正文内容；trim 每段首尾空白，中间换行保留。
 */
export function parseAboutBodyText(text: string): string[] | null {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  if (paragraphs.length === 0 || paragraphs.length > ABOUT_BODY_MAX_PARAGRAPHS) {
    return null;
  }
  if (paragraphs.join("").length > ABOUT_BODY_MAX_CHARS) {
    return null;
  }
  return paragraphs;
}

/** DB 里的 JSON 字符串 → 段落数组；空值/坏 JSON/非法结构回落默认正文 */
export function parseAboutBody(json: string | null | undefined): string[] {
  if (!json || !json.trim()) return [...DEFAULT_ABOUT_PARAGRAPHS];
  try {
    const value: unknown = JSON.parse(json);
    if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
      return [...DEFAULT_ABOUT_PARAGRAPHS];
    }
    const paragraphs = (value as string[]).map((item) => item.trim()).filter(Boolean);
    if (paragraphs.length === 0 || paragraphs.length > ABOUT_BODY_MAX_PARAGRAPHS) {
      return [...DEFAULT_ABOUT_PARAGRAPHS];
    }
    if (paragraphs.join("").length > ABOUT_BODY_MAX_CHARS) {
      return [...DEFAULT_ABOUT_PARAGRAPHS];
    }
    return paragraphs;
  } catch {
    return [...DEFAULT_ABOUT_PARAGRAPHS];
  }
}

/** 段落数组 → 编辑框纯文本（段间空行），供后台表单回填 */
export function serializeAboutBody(paragraphs: readonly string[]): string {
  return paragraphs.join("\n\n");
}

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
    "厂牌官网与工程实践档案：按日复盘记录决策、踩坑与验证，每条带 SHA-256 摘要可核对是否被改动。",
  brandMark: "LAITY",
  heroTitle: "数字档案，记录每一次工程决策。",
  heroSubtitle:
    "从五层防线到多租户证据站——按日工程实践，记录每一次决策与验证。给需要可核对工程证据的独立开发者与团队。",
  contactEmail: null,
  icp: null,
  policeIcp: null,
  authorName: "张磊",
  authorTitle: null,
  authorBio: null,
  authorLocation: null,
  githubUrl: null,
  repoUrl: null,
  aboutBody: [...DEFAULT_ABOUT_PARAGRAPHS],
  appearance: structuredClone(DEFAULT_APPEARANCE),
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

  const merged = { ...DEFAULT_SITE_CONFIG } as Record<string, unknown>;

  for (const field of SITE_CONFIG_FIELDS) {
    const value = row[field];
    if (typeof value === "string" && value.trim().length > 0) {
      const text = value.trim();
      merged[field] =
        field === "siteDescription" || field === "heroSubtitle"
          ? upgradeLegacyTerms(text)
          : text;
    }
  }

  // 关于页正文独立解析：坏 JSON 不拖垮整站配置，空值回落默认正文
  merged.aboutBody = parseAboutBody((row as SiteConfigRow & { aboutBody?: string | null }).aboutBody);

  // V7：外观配置独立解析，坏 JSON 不拖垮整站配置
  merged.appearance = parseAppearance((row as SiteConfigRow & { appearance?: string | null }).appearance);

  return merged as unknown as SiteConfigData;
}
