/**
 * 文件：src/lib/site.ts
 * 描述：站点对外标识的单源：正式域名（供 metadata、sitemap、robots 使用）与站点文案
 * 作者：张磊
 * 创建日期：2026-11-03
 * 修改记录：
 * - 2026-11-03: 初始创建，收拢此前散落的站点名与描述
 * - 2026-11-03: 补 siteIcp()：ICP 备案号走环境变量，未备案时页脚不出该行（上线合规位）
 * - 2026-11-03: 站点描述去掉"存证"口吻，改为可核对的技术事实；补 sitePoliceIcp() 与 siteContactEmail()
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-03: 站点描述与新导入的 24 篇工程实践对齐，与 src/lib/site-config-data.ts 默认值
 *               同步同一句（tests/site-config.test.ts 钉住两者逐字一致）；只改文案，路由与常量名未动。
 * - 2026-12-08: V22 安全——新增 jsonForScript()：JSON.stringify 不转义 <，后台可控字段若含
 *               </script> 会闭合 ld+json 脚本形成存储型 XSS；统一把 < 转成 \u003c 后再内插。
 * - 2026-12-11: 文案核对——siteDescription 去掉写死的"24 篇"（实测已 29 条，与首页同屏指标条
 *               自相矛盾）；改为不依赖计数的表述。与 site-config-data.ts 默认值逐字同步，DB 存量同改。
*/

// NEXTAUTH_URL 在开发（http://localhost:3000）与生产（https://<正式域名>）两套环境里
// 都必须是本站对外地址，GitHub 回调也依赖它，所以这里复用它而不是新增环境变量：
// 多一个 SITE_URL 就多一处"改了 A 忘了 B"的漂移点
export const siteName = "Laity 项目档案库";
export const siteDescription =
  "厂牌官网与工程实践档案：按日复盘记录决策、踩坑与验证，每条带 SHA-256 摘要可核对是否被改动。";

// 刻意在调用时读环境变量，不在模块加载时捕获：一是让回归测试能确定性地覆盖
// "已配置"与"未配置"两个分支（CI 的作业级 env 会设这个变量，模块级捕获会让用例随环境飘红），
// 二是本模块只在服务端求值，每次读的成本可以忽略
export function siteUrl(): string {
  const configured = process.env.NEXTAUTH_URL?.trim();

  return configured ? configured.replace(/\/+$/, "") : "http://localhost:3000";
}

// 备案号只在服务端读取，作为 prop 传给页脚组件——页脚是客户端组件，
// 直接 import 本模块会把 process.env 打进浏览器包
function readPublicTextEnv(name: string) {
  const value = process.env[name]?.trim();

  return value ? value : null;
}

export function siteIcp(): string | null {
  return readPublicTextEnv("SITE_ICP");
}

// 公安联网备案号（取得后才填；未设置时页脚不出这一行）
export function sitePoliceIcp(): string | null {
  return readPublicTextEnv("SITE_POLICE_ICP");
}

// 对外联系与侵权投诉邮箱。没有公开邮箱就不渲染，禁止拿个人邮箱硬凑
export function siteContactEmail(): string | null {
  return readPublicTextEnv("SITE_CONTACT_EMAIL");
}

// 供 ld+json dangerouslySetInnerHTML 用：JSON.stringify 不转义 '<'，后台可控字段（站点名/
// 描述/项目名/日志标题）含 '</script>' 会闭合脚本注入标记；转 \u003c 后语义不变但无法闭合标签。
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
