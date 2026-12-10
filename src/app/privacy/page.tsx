/**
 * 文件：src/app/privacy/page.tsx
 * 描述：隐私与数据说明页：讲清本站收集什么、存在哪里、怎么删，作为上线合规的公开承诺
 * 作者：张磊
 * 创建日期：2026-11-03
 * 修改记录：
 * - 2026-11-03: 初始创建（内容按当前实现逐条核对，不写做不到的承诺）
 * - 2026-11-03: 删除口径改到与代码一致：后台有「彻底删除」（需回填 slug），且图片对象不随删除移除（密钥无删除权限）
 * - 2026-11-04: 管理员登录段随 D20 改写：GitHub OAuth → 服务器里的管理员口令，并写明换口令不等于吊销会话
 * - 2026-11-04: 补上会话有效期的实际数值（12 小时，D25）——只说"过期前有效"等于没承诺
 * - 2026-11-04: 补一句被打回正文的本机暂存（D26）：该页按软件真实行为撰写，sessionStorage 这条是新引入的
 * - 2026-11-09: V2.0 Step 4-B 配套：登录口径改 GitHub OAuth（多租户，各账号读写自己的档案）；
 *               删掉"不接入第三方账号体系/只有一名管理员/无用户内容"三处已失实的承诺；
 *               OSS 前缀改记 logs/<账号>/；访问令牌不落地一句按 next-auth v4 源码核实（默认 JWT 不带 access_token）
 * - 2026-11-10: V2.0 Step 5 Commit 3：Token 段改口径——现在访问令牌经 AES-256-GCM 加密落库（仅用于拉取公开提交），不写入会话
 * - 2026-11-18: V5 Phase 0 常量单源：摘要段文案改引 src/lib/evidence-constants.ts，措辞逐字未动
 * - 2026-12-01: 返回首页链接按视觉铁律统一为 Inter（font-sans text-xs），移除中文标签专用宽字距，与 about/login 一致
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
 * - 2026-12-01 合规补强：Cookie 单列成节；补数据主体权利行使路径（查询/更正/删除）与处理时限，
 *               联系方式复用站点邮箱单源，未配置时指向页脚入口，不硬凑个人邮箱
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-10: V41 / D07 合规补强——按真实实现补「数据保留期限」与「未成年人」两节；
 *               运营主体全称与备案状态属上线前必填外部信息，不在公开页面放占位符。
*/
import type { Metadata } from "next";
import Link from "next/link";
import { PRIVACY_HASH_PARAGRAPH } from "@/lib/evidence-constants";
import { getSiteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "隐私与数据说明",
  description:
    "本站不追踪、不放第三方分析脚本：说明 GitHub 登录与会话 Cookie 的用途、内容与图片的存放位置，以及删除方式。",
};

const SECTIONS: { heading: string; body: string[] }[] = [
  {
    heading: "访客",
    body: [
      "访客浏览本站不需要注册，也不需要登录。站内没有统计代码、没有埋点、没有第三方分析脚本，也没有任何跟踪用的 Cookie 或像素。",
      "服务器与反向代理会按运维惯例记录访问请求的 IP、时间、User-Agent 与返回码，用于故障定位与容量判断；这些访问日志不做行为分析，也不与站内任何内容关联画像。传输由 nginx 终结 TLS，仅启用 TLS 1.2 与 1.3。",
    ],
  },
  {
    heading: "账号登录",
    body: [
      "后台对每个完成 GitHub 登录的账号开放，各账号只能读写自己的档案，互相隔离。登录走 GitHub OAuth：本站只向 GitHub 索取公开资料（用户名、昵称、公开邮箱）用于建立或认领账号，不接触你的 GitHub 口令。GitHub 返回的访问令牌通过 AES-256-GCM 加密后落库，仅用于拉取该账号的公开提交，不写入会话、不进 JWT。首次登录会自动建立账号，站内用户名即你的 GitHub 用户名。",
      "会话以签名 JWT 的形式存在浏览器 Cookie 中，有效期 12 小时，签名密钥只保存在服务器环境变量里；Cookie 里带的是基本资料与账号标识，除会话必需的 Cookie 外，登录后不再放置其他 Cookie。已签发的会话在过期前一直有效，需要立刻使全部登录态失效时，更换签名密钥即可让它们一起失效。",
    ],
  },
  {
    heading: "Cookie 使用说明",
    body: [
      "本站只使用会话必需的 Cookie：完成 GitHub 登录后由 NextAuth 写入 next-auth.session-token，内容是签名后的账号标识与基本资料，有效期 12 小时，用于识别已登录的后台会话。",
      "站内没有广告 Cookie、统计 Cookie 或第三方追踪像素，因此不展示 Cookie 同意横幅。你可以在浏览器设置里清除本站 Cookie，清除后即视为退出登录；该操作不影响其他网站的数据。",
    ],
  },
  {
    heading: "内容存在哪里",
    body: [
      "实践与项目的文字内容存放在自有服务器的 PostgreSQL 数据库中，按账号隔离；正文插图存放在阿里云对象存储（OSS），页面以直接链接引用。写入 OSS 使用的是最小权限子账号密钥——只允许向 logs/ 前缀写入，不能删除、不能列举，每个账号的插图落在各自的 logs/<账号>/ 子目录下。",
      PRIVACY_HASH_PARAGRAPH,
    ],
  },
  {
    heading: "下架与删除",
    body: [
      "已发布内容可以在后台一键下架，下架后前台立即不可见、并从站点地图中移除，正文摘要与历史发布时间作为留痕保留。后台另提供「彻底删除」：连正文、摘要与发布时间一起从数据库中消失，不可恢复，因此执行前要求原样输入该实践的标识作为确认。",
      "彻底删除不会移除正文里引用过的图片对象。写入对象存储用的是一把只有上传权限、没有删除与列举权限的最小权限密钥，这是刻意的配置；遗留对象由存储桶的生命周期规则清理，不由应用发起删除。",
      "站内内容全部由完成登录的账号在后台撰写与上传，账号之间互相隔离；访客没有评论区，也没有上传入口，因此不存在账号之外的第三方用户内容。",
      "后台编辑器在提交被服务端拒回时，会把当时正在写的两份正文暂存在这台浏览器的 sessionStorage 里，只为把稿子还给你：它不落服务器、不进数据库、不随请求发出，按记录标识分键，回填一次或关闭标签页即清除。",
    ],
  },
  {
    heading: "数据保留多久",
    body: [
      "会话 Cookie 在 12 小时后过期；清除浏览器 Cookie 会立即结束会话。编辑器被拒回时暂存在 sessionStorage 里的草稿，回填一次或关闭标签页即清除，不留在本站服务器上。",
      "你发布的内容没有自动过期时间：实践、项目与插图会一直保留，直到你主动下架或彻底删除。下架只让内容在前台不可见，摘要与历史发布时间作为留痕保留；彻底删除会从数据库中移除正文、摘要与发布时间，且不可恢复。",
      "服务器与反向代理的访问日志按运维需要保留，用于故障定位与容量判断，不做行为分析；后台审计记录只保存动作类型、对象标识与发生时间，不保存正文。两者的保留期由服务器的日志轮转策略决定，本站不把它们用于内容画像。",
    ],
  },
  {
    heading: "未成年人",
    body: [
      "本站是个人工程实践档案，面向成年人阅读与技术交流，不面向 14 周岁以下的儿童，也不会明知地收集未满 14 周岁儿童的个人信息。",
      "如果你认为站内存在未成年人留下的内容，或有未成年人误提交了信息，请通过下方联系入口说明情况；核实后我们会删除相关内容。",
    ],
  },
];

export default async function PrivacyPage() {
  // 权利行使路径按后台配置的站点邮箱单源渲染；未配置时指向页脚入口，不写死任何个人邮箱
  const contact = (await getSiteConfig()).contactEmail;
  const sections = [
    ...SECTIONS,
    {
      heading: "你的权利与联系方式",
      body: [
        "如果你在本站留下了内容，或认为某项个人信息的处理需要查询、更正或删除，可以通过下方联系入口提出申请。我们会在收到请求后 15 个工作日内处理并回复；法律法规要求留存的记录除外。",
        contact
          ? `联系邮箱：${contact}（与侵权投诉共用同一入口）。来信请说明涉及的账号或内容标识，便于定位。`
          : "联系入口见页脚「侵权投诉与联系」；该入口由站主配置公开邮箱后显示。",
      ],
    },
  ];

  return (
    <main id="main" className="mx-auto max-w-[720px] px-6 py-24">
      <Link
        href="/"
        className="font-sans text-xs text-ink-soft hover:text-ink"
      >
        ← 返回首页
      </Link>

      <header className="mt-8 border-b border-hairline pb-8">
        <h1 className="text-[32px] font-medium">隐私与数据说明</h1>
        <p className="mt-4 font-mono text-[11px] text-ink-soft">
          这份说明只描述本站当前真实的行为，不承诺做不到的事。
        </p>
      </header>

      <div className="mt-12 space-y-12">
        {sections.map((section) => (
          <section key={section.heading}>
            <h2 className="font-sans text-sm font-medium text-ink">
              {section.heading}
            </h2>
            <div className="mt-4 space-y-4 text-lg leading-relaxed">
              {section.body.map((paragraph) => (
                <p key={paragraph.slice(0, 16)}>{paragraph}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
