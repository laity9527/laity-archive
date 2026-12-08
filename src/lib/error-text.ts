/**
 * 文件：src/lib/error-text.ts
 * 描述：错误码到用户文案的唯一映射表，供后台各页与登录页共用；VAL_001 因表单不同给不同细则
 * 作者：张磊
 * 创建日期：2026-11-02
 * 修改记录：
 * - 2026-11-02: 合并原先散在 5 处的文案表；AUTH_001 统一成"会话已失效，请重新登录后再试。"
 * - 2026-11-03: 补 LOG_003（发布前敏感信息确认门）与 LOG_004（删除需回填 slug 确认）
 * - 2026-11-04: 登录改本地口令：删 AccessDenied（GitHub 白名单专用），补 CredentialsSignin，Configuration 不再指 OAuth
 * - 2026-11-04: 补逐字段文案与 PRJ_003；Configuration 不再念出环境变量名（D26）——这一行会渲染在公开的
 *               /login 上，任何人敲 ?error=Configuration 就能看到本站配了哪些密钥变量
 * - 2026-11-10: V2.0 Step 5 Commit 2：补 SYNC_001/002/003（未绑定/授权失效/GitHub 不可达）
 * - 2026-11-10: Step 5 修复轮：SYNC_002 文案改为"授权不足，请重新登录"；scope 补 public_repo
 * - 2026-11-10: V2.0 文档口径收口（I078）：删口令时代的 CredentialsSignin 与仅 email provider 用的
 *               Verification（均为死码），按 next-auth v4 源码补 OAuthSignin/AccessDenied/OAuthCallback/
 *               OAuthCreateAccount/OAuthAccountNotLinked/Callback 六个码
 * - 2026-11-10: Step 6 Commit 2：补 AI_001（生成失败/超时/解析失败，降级保留「（等待补充）」）/
 *               AI_002（单次 Commit 条数超 F22 的 12 条上限）
 * - 2026-11-13: AI 错误码拆分；AI_002 的 Commit 上限随 ai-prompt 从 12 提到 20
 * - 2026-11-18: V5 Phase 1：补 LOG_005（裁决为被推翻时必填裁决依据）；
 *               模型改名 Log→Trace / Revision→TraceRevision，注释随机械替换同步
 * - 2026-11-18: V5 Phase 1 任务 7：补 TOPIC_001/002/003/004（主题后台管理动作结果码）
 * - 2026-11-19: V5 Phase 2 任务 1：补 LEAD_001/002/003/004（线索提交限流/校验/不存在/状态变更）
 * - 2026-11-19: V5 Phase 2 收尾自检：补 LEAD_005（最短填写时长不足）
 * - 2026-11-26: FORM-RISK-08：补 VERIFY_002（核验摘要格式错误）
 * - 2026-11-26: FORM-RISK-09：日志 slug 文案允许小写字母或数字开头，与 SLUG_SOURCE 一致
 * - 2026-11-27: ERR-RISK-01：补 SEARCH_001（搜索词超长）
 * - 2026-11-30: 契约路径由 docs/openapi.yaml 迁移至 docs/contracts/openapi.yaml
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-07: V20 登录文案——补 LOGIN_001/002，供登录表单的前置校验与未知失败兜底共用。
 * - 2026-12-08: V24 权限收口——补 PERM_001（角色无权），供 403 JSON 与后台受限页共用。
*/

export const ERROR_TEXT: Record<string, string> = {
  AUTH_001: "会话已失效，请重新登录后再试。",
  // V24 权限收口：会话有效但角色无权执行该操作
  PERM_001: "当前角色无权执行此操作。",
  // V20 登录表单：空值前置校验与网络/未知失败分开，避免把"查看服务端日志"暴露给登录者
  LOGIN_001: "请填写账号和密码后再登录。",
  LOGIN_002: "登录没有完成，请检查网络后重试；若账号已停用，请联系站主。",
  LOG_001: "slug 已被占用，换一个。",
  LOG_002: "实践不存在，可能已被删除。",
  LOG_003:
    "正文里有疑似敏感信息（手机号、身份证号、密钥、内网地址等）。请先核对并删改；确认无误再勾选「已核对，仍要发布」。",
  LOG_004: "删除没有执行：确认框里要原样填入这条实践的 slug。",
  LOG_005: "裁决为「被推翻」时必须填写裁决依据。",
  // V5 Phase 1：主题后台管理的动作结果码
  TOPIC_001: "主题标识冲突，换一个名称。",
  TOPIC_002: "名称必填且不超过 40 字，描述不超过 120 字，排序必须是整数。",
  TOPIC_003: "该主题仍关联着工程实践，先解绑再删除。",
  TOPIC_004: "主题不存在，或删除前未勾选确认。",
  // V5 Phase 2：线索提交与流转的动作结果码
  LEAD_001: "提交太频繁：同一地址 5 分钟内只能提交一次，请稍后再试。",
  LEAD_002: "线索表单填写不完整或格式不对，请检查后重试。",
  LEAD_003: "线索不存在，可能已被删除。",
  LEAD_004: "线索状态不能这样变更，或删除前未勾选确认。",
  LEAD_005: "提交太快了，请稍等几秒再试。",
  // V5 Phase 2：媒体库上传与流转的动作结果码
  MEDIA_001: "文件类型不在白名单里（仅支持常见图片与文档，禁止可执行文件）。",
  MEDIA_002: "文件超过大小上限，或内容与声明的类型不符。",
  MEDIA_003: "媒体或目标轨迹不存在，可能已被删除。",
  MEDIA_004: "媒体状态不能这样变更，或删除前未勾选确认。",
  // V5 Phase 2：服务介绍与 FAQ 的动作结果码
  SERVICE_001: "服务名称或内容冲突，换一个。",
  SERVICE_002: "标题必填且不超过 60 字，简介不超过 200 字，正文不超过 20000 字，排序必须是整数。",
  SERVICE_003: "服务不存在，可能已被删除。",
  SERVICE_004: "服务状态不能这样变更，或删除前未勾选确认。",
  FAQ_001: "常见问题内容冲突，换一个。",
  FAQ_002: "问题必填且不超过 200 字，回答不超过 20000 字，排序必须是整数。",
  FAQ_003: "常见问题不存在，可能已被删除。",
  FAQ_004: "常见问题状态不能这样变更，或删除前未勾选确认。",
  // V5 Phase 1：/verify 核验接口与页面（实现时登记，契约见 docs/contracts/openapi.yaml）
  VERIFY_001: "未找到该摘要对应的已发布版本。",
  VERIFY_002: "摘要格式不合法：请提供 64 位小写十六进制内容摘要。",
  PRJ_001: "该项目下还有实践，禁止删除。",
  PRJ_002: "slug 已被占用，换一个。",
  PRJ_003: "删除没有执行：请再点一次「确认删除」。",
  PRJ_004: "项目不存在，可能已被删除。",
  IMG_001: "图片不合格：仅支持 jpg / png / webp / gif，且不超过 5MB。",
  SYNC_001: "尚未绑定 GitHub 授权：请退出并重新登录一次，再点同步。",
  SYNC_002: "同步失败：GitHub 授权不足，请先退出登录，重新授权以获取仓库读取权限。",
  SYNC_003: "暂时连不上 GitHub，请稍后再试。",
  // Step 6 / F22：AI 辅助生成的动作结果码
  AI_001: "AI 生成失败，请稍后重试或手动补全。",
  AI_002: "单次最多处理 20 条 Commit，请分次生成。",
  AI_003: "未配置 AI_API_KEY，AI 帮写不可用；请补齐环境变量后重启服务。",
  AI_004: "AI 接口请求失败或超时；请检查网络、密钥与模型名。",
  AI_005: "AI 返回内容无法解析，请重试或手动补全。",
  AI_006: "没有可依据的标题或正文；请先写标题或一段草稿。",
  // F25 全站数据导出的动作结果码（查库或组装异常）
  EXPORT_001: "导出失败，请稍后重试。",
  SEARCH_001: "搜索词过长，请缩短到 80 字以内。",
  // NextAuth v4 OAuth 链路实际会回跳的码（core/routes/signin.js 与 callback.js 实查）
  OAuthSignin: "发起 GitHub 登录失败，请稍后再试。",
  AccessDenied: "GitHub 授权被拒绝或已取消。",
  OAuthCallback: "GitHub 登录回调处理失败，请再试一次。",
  OAuthCreateAccount: "账号建立失败，请稍后再试或查看服务端日志。",
  OAuthAccountNotLinked: "该 GitHub 账号与已有账号的绑定发生冲突，请联系站主。",
  Callback: "登录回调没有完成，可以再试一次。",
  Configuration: "登录没有配好，服务器侧缺少必需的密钥或地址，请查看服务端日志。",
  Default: "登录没有完成，可以再试一次。",
};

// 这里用相对路径带扩展名，而不是项目里通行的 @/lib：`npm test` 是 node --test 直跑 TS，
// 它不读 tsconfig 的 paths，@/ 别名会解析失败；同 prisma/seed.ts 引 content-hash 的处理（I027）
import { LIMITS } from "./forms.ts";

// VAL_001 的细则取决于出错的是哪张表单，不能合成一句
const VAL_001_TEXT: Record<"log" | "project", string> = {
  log: `参数不合法：标题必填（≤${LIMITS.title} 字）、slug 用小写字母数字连字符、标签最多 ${LIMITS.tags} 个且每个 ≤${LIMITS.tag} 字、BEFORE 不能为空、AFTER 不早于 BEFORE。`,
  project: "参数不合法：slug 只能用小写字母、数字与连字符（2–64 位），名称必填。",
};

export type LogField =
  | "id"
  | "project"
  | "slug"
  | "title"
  | "tags"
  | "series"
  | "beforeDate"
  | "afterDate"
  | "beforeContent"
  | "lessonLearned"
  // V5 Phase 1：五要素与裁决字段
  | "verdict"
  | "verdictNote"
  | "scopeMd"
  | "riskMd"
  | "rollbackMd"
  | "impactMd";

export type ProjectField = "slug" | "name" | "kind" | "status" | "summary" | "repoUrl";

// 服务端把 VAL_001 拆到具体字段后经 ?field= 回传，页面据此标住那个控件；
// 每条文案只说这一处怎么改，不复述整张表单的规则
// 键类型是联合，但 field 来自 URL（是 string），所以查表走下面的窄函数；
// 表本身仍按完整字段联合声明，少写一条文案就直接编译不过
const VAL_FIELD_TEXT: {
  log: Record<LogField, string>;
  project: Record<ProjectField, string>;
} = {
  log: {
    id: "这条记录的标识不合法，回概览重新进入编辑页。",
    project: "请选择一个存在的项目——列表里找不到你要的那个，先去项目管理建一条。",
    slug: "slug 要以小写字母或数字开头，只用字母、数字与连字符，2–64 位。",
    title: `标题必填，且不超过 ${LIMITS.title} 字。`,
    tags: `标签最多 ${LIMITS.tags} 个，单个不超过 ${LIMITS.tag} 字。`,
    series: `系列名不超过 ${LIMITS.series} 字，可留空。`,
    beforeDate: "BEFORE 日期没填或不是可解析的时间。",
    afterDate: "AFTER 日期要能解析，且不早于 BEFORE。",
    beforeContent: "BEFORE 正文不能为空。",
    lessonLearned: `经验总结不超过 ${LIMITS.lesson} 字。`,
    verdict: "裁决取值只能是待验证、已验证或被推翻。",
    verdictNote: `裁决依据不超过 ${LIMITS.verdictNote} 字；裁决为被推翻时必填。`,
    scopeMd: `范围说明不超过 ${LIMITS.element} 字，可留空。`,
    riskMd: `风险说明不超过 ${LIMITS.element} 字，可留空。`,
    rollbackMd: `回滚说明不超过 ${LIMITS.element} 字，可留空。`,
    impactMd: `影响说明不超过 ${LIMITS.element} 字，可留空。`,
  },
  project: {
    slug: "slug 只能用小写字母、数字与连字符（2–64 位）。",
    name: `名称必填，且不超过 ${LIMITS.projectName} 字。`,
    kind: "类型不在允许的取值里。",
    status: "状态不在允许的取值里。",
    summary: `简介不超过 ${LIMITS.projectSummary} 字。`,
    repoUrl: "仓库地址要写成 http 或 https 的完整链接。",
  },
};

// URL 里的 field 是任意字符串，只能这样查一次：命中就给具体文案，不命中由调用方回落整句
function fieldText(form: "log" | "project", field: string): string | undefined {
  const table = VAL_FIELD_TEXT[form] as Readonly<Record<string, string>>;

  return table[field];
}

export function errorTextOf(
  code: string,
  form?: "log" | "project",
  field?: string,
): string {
  if (code === "VAL_001") {
    const perField = form && field ? fieldText(form, field) : undefined;

    if (perField) {
      return perField;
    }

    return form ? VAL_001_TEXT[form] : "参数不合法，请检查表单。";
  }

  return ERROR_TEXT[code] ?? code;
}
// 2026-11-17: 材料前窗口切口占位行（TraceRevision 模型进 ① 后第 1500 行落在空行）；
// 错误码表与回退文案未变，本行只为让切口落在完整源码行。

// 后台横幅会把 ?error= 的值原样打成一枚码标签（截图留证要用）。但 URL 是任何人可改的，
// 未知码不该回显到管理页上——已知码照打，其余一律换成中性标签
export function errorCodeChip(code: string): string {
  const known = code === "VAL_001" || Object.prototype.hasOwnProperty.call(ERROR_TEXT, code);

  return known ? code : "未收录的错误码";
}
