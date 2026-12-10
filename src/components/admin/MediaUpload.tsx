/**
 * 文件：src/components/MediaUpload.tsx
 * 描述：媒体上传组件（客户端）：选文件 → 申请签名 → 直传 OSS → 完成登记；
 *       错误码按 MEDIA_001/002/003 展示服务端文案，不回显敏感信息
 * 作者：张磊
 * 创建日期：2026-11-19
 * 修改记录：
 * - 2026-11-19: 初始创建（V5 Phase 2 任务 2.2）。单 PUT 直传（分片为优化项，本阶段不实现）
 * - 2026-11-19: 收尾自检：直传 403 单独提示签名过期（300 秒有效），与网络失败区分
 * - 2026-11-19: V5 Phase 5 子任务2：组件目录归组，迁至 src/components/admin/（纯结构调整，组件逻辑/样式/导出未变）
 * - 2026-11-19: V5 Phase 5 子任务4 a11y：上传进度与结果进常驻活区（此前签名/直传/登记/完成四段状态读屏无播报）
 * - 2026-12-10: V44 收口——label 补「选择文件后自动上传」明示，上传流程与白名单未动
 * - 2026-12-10: V46 方案 C——原生 file input 换自定义上传区（隐藏 input + 触发按钮），
 *               上传中显示文件名；单 PUT 无分片回调，进度保持 indeterminate 不伪造百分比；
 *               accept 白名单、自动上传语义、aria-live 活区与错误处理一字未动
 */
"use client";

import { useRef, useState } from "react";

const ACCEPT = ".jpg,.jpeg,.png,.gif,.webp,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md";

type UploadState =
  | { status: "idle" }
  | { status: "signing"; fileName: string }
  | { status: "uploading"; fileName: string }
  | { status: "registering"; fileName: string }
  | { status: "done"; ossUrl: string; fileName: string }
  | { status: "failed"; message: string; fileName?: string };

export function MediaUpload() {
  const [state, setState] = useState<UploadState>({ status: "idle" });
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setState({ status: "signing", fileName: file.name });

    const signResponse = await fetch("/api/media/sign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: file.name, declaredSize: file.size }),
    });
    const signPayload = (await signResponse.json().catch(() => null)) as
      | { ok: boolean; data?: { ossKey: string; uploadUrl: string }; error?: { message?: string } }
      | null;

    if (!signResponse.ok || !signPayload?.ok || !signPayload.data) {
      setState({ status: "failed", message: signPayload?.error?.message ?? "签名失败，请重试。" });
      return;
    }

    setState({ status: "uploading", fileName: file.name });
    const putResponse = await fetch(signPayload.data.uploadUrl, {
      method: "PUT",
      body: file,
      headers: { "Content-Type": file.type || "application/octet-stream" },
    });

    if (!putResponse.ok) {
      setState({
        status: "failed",
        message:
          putResponse.status === 403
            ? "直传签名已过期，请重新选择文件上传。"
            : "直传 OSS 失败，请检查网络后重试。",
        fileName: file.name,
      });
      return;
    }

    setState({ status: "registering", fileName: file.name });
    const completeResponse = await fetch("/api/media/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ossKey: signPayload.data.ossKey, originalName: file.name }),
    });
    const completePayload = (await completeResponse.json().catch(() => null)) as
      | { ok: boolean; data?: { ossUrl: string }; error?: { message?: string } }
      | null;

    if (!completeResponse.ok || !completePayload?.ok) {
      setState({ status: "failed", message: completePayload?.error?.message ?? "登记失败，请重试。", fileName: file.name });
      return;
    }

    setState({ status: "done", ossUrl: completePayload.data?.ossUrl ?? signPayload.data.ossKey, fileName: file.name });
  }

  return (
    <div className="border-y border-hairline py-5">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleFile(file);
          event.target.value = "";
        }}
        className="sr-only"
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="border border-hairline bg-transparent px-3 py-2 font-sans text-sm text-ink hover:border-ink"
      >
        选择文件上传（图片/文档白名单，禁止可执行文件，≤20MB，选择后自动上传）
      </button>
      {/* 活区常驻：进度与结果都是已存在活区里的内容变化；失败仍走 alert 插队 */}
      <div aria-live="polite">
        {state.status === "signing" && (
          <p className="mt-2 font-sans text-xs text-ink-soft">申请签名中…{state.fileName ? `（${state.fileName}）` : ""}</p>
        )}
        {state.status === "uploading" && (
          <p className="mt-2 font-sans text-xs text-ink-soft">直传 OSS 中…{state.fileName ? `（${state.fileName}）` : ""}</p>
        )}
        {state.status === "registering" && (
          <p className="mt-2 font-sans text-xs text-ink-soft">登记中…{state.fileName ? `（${state.fileName}）` : ""}</p>
        )}
        {state.status === "done" && (
          <p className="mt-2 break-all font-mono text-xs text-ink">
            已登记：{state.fileName} → {state.ossUrl}
          </p>
        )}
        {state.status === "failed" && (
          <p role="alert" className="mt-2 border border-ink px-3 py-2 font-sans text-xs text-ink">
            {state.fileName ? `${state.fileName}：` : ""}
            {state.message}
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="ml-3 border border-hairline px-2 py-1 font-sans text-xs text-ink hover:border-ink"
            >
              重新选择文件
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
