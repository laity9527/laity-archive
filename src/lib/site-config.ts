/**
 * 文件：src/lib/site-config.ts
 * 描述：站点配置的数据访问层。后台写入 SiteConfig 单例行，前台经本模块读取。
 * 作者：张磊
 * 创建日期：2026-12-01
 * 修改记录：
 * - 2026-12-01: 初始创建。项目首次引入跨请求缓存：读侧 "use cache" + cacheTag，
 *               写侧由 settings-actions.ts 调 revalidateTag，形成完整失效闭环
 *               （AGENTS.md 缓存铁律：不允许只有 use cache 没有 tag 的假闭环）。
 *               DB 不可达时回退 DEFAULT_SITE_CONFIG，保证构建期与 CI 无库也能出页面。
 * - 2026-12-07: V20 缓存一致性——把 DB 查询与兜底拆成两层：内层只缓存"真实查询结果"，
 *               外层才在异常时回退默认；避免把临时的数据库故障固化进缓存。
 * - 2026-12-11: 生产构建修复——NEXT_PHASE=phase-production-build 时不查库，直接回默认配置。
 */
import { cacheTag } from "next/cache";
import { db } from "@/lib/db";
import {
  DEFAULT_SITE_CONFIG,
  SITE_CONFIG_ID,
  mergeSiteConfig,
  type SiteConfigData,
} from "./site-config-data";

/** 配置变更时的失效标签。写侧必须用同一个常量，禁止各自写字符串字面量 */
export const SITE_CONFIG_CACHE_TAG = "site-config";

/**
 * 只缓存"真实查到的配置"：异常直接抛出，不进缓存。
 * 缓存标签仍挂在这里，写侧的 revalidateTag 无需改动。
 */
async function loadSiteConfig(): Promise<SiteConfigData> {
  "use cache";
  cacheTag(SITE_CONFIG_CACHE_TAG);

  const row = await db.siteConfig.findUnique({
    where: { id: SITE_CONFIG_ID },
  });

  return mergeSiteConfig(row);
}

/**
 * 读取生效中的站点配置。后台保存后由 revalidateTag 失效。
 * 注意：不要在客户端组件里调用——本模块 import 了服务端 db。
 */
export async function getSiteConfig(): Promise<SiteConfigData> {
  // Docker builder 的 DATABASE_URL 是不可达占位串；构建期不查库，运行时首次请求再查（兜底不进缓存）。
  if (process.env.NEXT_PHASE === "phase-production-build") {
    return { ...DEFAULT_SITE_CONFIG };
  }

  try {
    return await loadSiteConfig();
  } catch {
    // 构建期/CI 无库或临时故障：用同步基线出页面。关键是这里不缓存兜底值，
    // 数据库恢复后下一次请求会重新查库，不会把一次故障固化成"永久默认配置"。
    return { ...DEFAULT_SITE_CONFIG };
  }
}
