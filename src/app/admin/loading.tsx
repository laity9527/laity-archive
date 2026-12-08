/**
 * 文件：src/app/admin/loading.tsx
 * 描述：后台路由级加载骨架——导航切换时先占位，复用既有令牌类，不渲染任何业务数据；
 *       仅呈现骨架块与文字提示，避免慢查询期间出现空白内容区。
 * 作者：张磊
 * 创建日期：2026-12-07
 * 修改记录：
 * - 2026-12-07: V20 初始创建——后台加载态，骨架只做排版占位，取数与鉴权完全不在此文件。
 */
export default function AdminLoading() {
  return (
    <div role="status" aria-live="polite" className="mt-8">
      <span className="sr-only">后台内容加载中</span>
      <div className="ui-panel p-5" aria-hidden>
        <div className="h-3 w-24 bg-line" />
        <div className="mt-4 h-7 w-2/5 max-w-[320px] bg-line" />
        <div className="mt-3 h-3 w-3/4 max-w-[520px] bg-line" />
      </div>
      <div className="ui-panel mt-6 p-5" aria-hidden>
        <div className="h-3 w-32 bg-line" />
        <div className="mt-6 grid gap-3">
          <div className="h-3 w-full bg-line" />
          <div className="h-3 w-4/5 bg-line" />
          <div className="h-3 w-2/3 bg-line" />
        </div>
      </div>
    </div>
  );
}
