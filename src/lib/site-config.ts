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
 * 读取生效中的站点配置。带跨请求缓存，后台保存后由 revalidateTag 失效。
 * 注意：不要在客户端组件里调用——本模块 import 了服务端 db。
 */
export async function getSiteConfig(): Promise<SiteConfigData> {
  "use cache";
  cacheTag(SITE_CONFIG_CACHE_TAG);

  try {
    const row = await db.siteConfig.findUnique({
      where: { id: SITE_CONFIG_ID },
    });

    return mergeSiteConfig(row);
  } catch {
    // 构建期/CI 可能没有数据库，或临时连不上；此时用同步基线出页面，
    // 不让站点配置把全站渲染拖垮。恢复后由缓存失效或重启重新读取。
    return { ...DEFAULT_SITE_CONFIG };
  }
}
