/**
 * 文件：src/components/admin/AdminHelp.tsx
 * 描述：后台模块使用说明：把「这是什么 / 怎么用 / 前台在哪」集中成一处原生折叠面板，
 *       避免每个页面各写一段导致口径漂移。纯展示组件，无业务逻辑、无路由副作用。
 * 作者：张磊
 * 创建日期：2026-12-02
 * 修改记录：
 * - 2026-12-02: V10 后台可用性——新增统一说明面板；媒体库、系列、主题、统计、审计、服务、
 *               常见问题、联系线索共用同一套文案入口，页面只传 kind。
 */
import Link from "next/link";

type HelpKey = "media" | "series" | "topics" | "stats" | "audit" | "services" | "faqs" | "leads";

type HelpEntry = {
  title: string;
  what: string;
  steps: string[];
  front?: { href: string; label: string };
};

const HELP: Record<HelpKey, HelpEntry> = {
  media: {
    title: "媒体库",
    what: "上传图片、PDF 等附件的材料库。文件本身不自动出现在前台，必须绑定到一条实践；标记为「证据」后才会进入该实践详情的证据区块。",
    steps: [
      "用页面顶部的上传区选择文件，上传后在此列表看到文件名、大小与摘要。",
      "未绑定的文件点「选择轨迹」并指定一条实践，完成绑定；解绑点「解绑」。",
      "勾选「证据」并保存标记，前台实践详情页的证据区块会展示它。",
      "删除是软删除，列表仍可见并带「已删除」标记；不需要展示时解绑即可。",
    ],
    front: { href: "/logs", label: "实践大厅（打开任一实践详情）" },
  },
  series: {
    title: "系列",
    what: "把多条实践串成一个连续专题（例如「迁移复盘」）。前台会显示系列进度、上一篇与下一篇，方便读者按顺序读。",
    steps: [
      "在这里新建系列，填写名称与摘要；名称创建后可改，slug 保持不变。",
      "打开实践编辑器，在「系列」字段选择这个系列并保存。",
      "前台对应实践页会出现系列入口与进度；不填系列的实践不受影响。",
      "系列下还有实践时无法删除，需先到实践编辑器逐一解绑。",
    ],
    front: { href: "/logs", label: "实践大厅（系列入口在详情页）" },
  },
  topics: {
    title: "主题",
    what: "给实践打的标签，用于按主题筛选与归档。和系列的区别：主题是横向分类，系列是纵向连载。",
    steps: [
      "在这里新建主题名称。",
      "在实践编辑器里勾选主题并保存。",
      "前台实践大厅的筛选区与标签页即可按主题浏览。",
    ],
    front: { href: "/tags", label: "标签页" },
  },
  stats: {
    title: "统计",
    what: "只读看板，汇总项目、发布、草稿等数据，用于快速判断档案库的更新状态。这里的数据来自已有实践与项目，不能在此编辑。",
    steps: [
      "看总量与近期发布趋势，判断是否需要补写实践。",
      "要改内容，回到「实践」「项目」等管理页；统计会在下次访问时刷新。",
    ],
  },
  audit: {
    title: "审计",
    what: "后台操作留痕：发布、删除、设置变更等动作会记录在这里，只读，用于回溯「谁在什么时候改了什么」。",
    steps: [
      "按时间查看事件列表，定位某次变更。",
      "需要撤销内容变更时，到对应内容页操作或到实践详情页看历史快照。",
    ],
  },
  services: {
    title: "服务",
    what: "对外提供的服务条目。只有标记为「启用」的条目才会在前台展示，禁用条目只留在后台。",
    steps: [
      "在这里填写服务名称、摘要与正文。",
      "确认「启用」后再保存。",
      "前台服务页与首页服务卡片只显示已启用条目。",
    ],
    front: { href: "/services", label: "服务页" },
  },
  faqs: {
    title: "常见问题",
    what: "FAQ 条目，用于回答访客常见疑问。只有启用的条目会在前台展示。",
    steps: [
      "在这里维护问题与答案并标记启用。",
      "前台常见问题页与首页常见问题区同步显示；首页常见问题区可在外观配置里单独关闭。",
    ],
    front: { href: "/faq", label: "常见问题页" },
  },
  leads: {
    title: "联系线索",
    what: "前台联系表单的收件箱。访客提交的信息只进这里，不对外公开；这里也不提供对外发布动作。",
    steps: [
      "查看访客留下的联系信息与需求描述。",
      "按线索内容与访客联系，处理完可在此标记状态（若该条目提供状态字段）。",
    ],
    front: { href: "/lead", label: "联系表单" },
  },
};

export function AdminHelp({ kind }: { kind: HelpKey }) {
  const entry = HELP[kind];
  return (
    <details className="admin-help">
      <summary>
        <span>这是什么 · 怎么用？</span>
        <span className="admin-help__tag">{entry.title}</span>
        <span aria-hidden="true" className="admin-help__chevron">▾</span>
      </summary>
      <div className="admin-help__body">
        <p>{entry.what}</p>
        <ol>
          {entry.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {entry.front && (
          <p className="admin-help__front">
            前台位置：<Link href={entry.front.href}>{entry.front.label} →</Link>
          </p>
        )}
      </div>
    </details>
  );
}
