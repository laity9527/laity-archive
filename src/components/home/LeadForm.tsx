/**
 * 文件：src/components/home/LeadForm.tsx
 * 描述：线索提交表单（客户端）：HTML 声明式校验 + 提交前复核，POST /api/lead；
 *       成功只展示通用回执，不回显任何敏感信息，不暴露后台入口
 * 作者：张磊
 * 创建日期：2026-11-19
 * 修改记录：
 * - 2026-11-19: 初始创建（V5 Phase 2 任务 1.2）。限流与校验在服务端兜底，本组件只做
 *               客户端体验层校验与提交状态展示
 * - 2026-11-19: V5 Phase 2 收尾自检（负责人确认补齐②）：蜜罐 website 隐藏字段 +
 *               renderedAt 渲染时间戳（<3s 服务端拒收），正常用户不可见不受影响
 * - 2026-11-19: V5 Phase 5 子任务2：组件目录归组，迁至 src/components/home/（纯结构调整，组件逻辑/样式/导出未变）
 * - 2026-11-19: V5 Phase 5 子任务4 a11y：提交回执改常驻活区（成功类 role=status 条件挂载时读屏不一定播报）
 * - 2026-11-26: FORM-RISK-01：需求类型下拉改用服务端共享的封闭枚举常量
 * - 2026-12-01: 授权重构前后台视觉/菜单/排版/操作——表单接入统一字段/按钮层，标签与回执更清晰；
 *               蜜罐、时间戳与 API 提交契约一字未动。
 */
"use client";

import { useState } from "react";
import { LEAD_REQ_TYPES } from "@/lib/lead-validate";

export function LeadForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "failed">("idle");
  const [message, setMessage] = useState("");
  const [renderedAt] = useState(() => Date.now());

  async function handleSubmit(formData: FormData) {
    setStatus("sending");
    setMessage("");

    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const reqType = String(formData.get("reqType") ?? "").trim();
    const messageText = String(formData.get("message") ?? "").trim();

    if (!name || !email || !reqType || !messageText) {
      setStatus("failed");
      setMessage("请把姓名、邮箱、需求类型与留言都填完整。");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setStatus("failed");
      setMessage("邮箱格式不对，请检查后重试。");
      return;
    }

    const response = await fetch("/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        reqType,
        evidenceReq: String(formData.get("evidenceReq") ?? "").trim(),
        message: messageText,
        website: String(formData.get("website") ?? "").trim(),
        renderedAt: Number(formData.get("renderedAt") ?? 0),
      }),
    });

    const payload = (await response.json().catch(() => null)) as
      | { ok: boolean; error?: { message?: string } }
      | null;

    if (response.ok && payload?.ok) {
      setStatus("done");
      setMessage("已收到，我会尽快回复你。");
    } else {
      setStatus("failed");
      setMessage(payload?.error?.message ?? "提交没有完成，请稍后再试。");
    }
  }

  return (
    <form action={handleSubmit} className="ui-form-grid">
      <div aria-hidden="true" className="absolute h-0 w-0 overflow-hidden">
        <label>
          网站地址（人不要填写）
          <input name="website" tabIndex={-1} autoComplete="off" className="h-0 w-0" />
        </label>
      </div>
      <input type="hidden" name="renderedAt" value={renderedAt} />

      <p className="font-sans text-xs leading-relaxed text-ink-soft">
        留一个联系方式，说明你想做什么。带 <span className="font-mono text-accent">*</span> 的项必填。
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="ui-field">
          <span className="ui-field-label">姓名 <span aria-hidden className="font-mono text-accent">*</span></span>
          <input
            name="name"
            required
            maxLength={40}
            autoComplete="name"
            className="ui-input"
          />
        </label>
        <label className="ui-field">
          <span className="ui-field-label">邮箱 <span aria-hidden className="font-mono text-accent">*</span></span>
          <input
            name="email"
            type="email"
            required
            maxLength={100}
            autoComplete="email"
            className="ui-input"
          />
        </label>
      </div>

      <label className="ui-field">
        <span className="ui-field-label">需求类型 <span aria-hidden className="font-mono text-accent">*</span></span>
        <select name="reqType" defaultValue="" className="ui-input">
          <option value="" disabled>请选择</option>
          {LEAD_REQ_TYPES.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </label>

      <label className="ui-field">
        <span className="ui-field-label">希望留存哪些交付证据（可空）</span>
        <input name="evidenceReq" maxLength={200} className="ui-input" />
      </label>

      <label className="ui-field">
        <span className="ui-field-label">留言 <span aria-hidden className="font-mono text-accent">*</span></span>
        <textarea name="message" required maxLength={2000} rows={5} className="ui-input" />
      </label>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={status === "sending"} className="ui-btn ui-btn--primary">
          {status === "sending" ? "提交中…" : "提交线索"}
        </button>
        <span className="font-sans text-xs text-ink-soft">提交后不在此页回显你的内容。</span>
      </div>

      <div aria-live="polite">
        {message && (
          <p
            role={status === "failed" ? "alert" : undefined}
            className={`ui-alert ${status === "failed" ? "" : "border-l-line-strong"}`}
          >
            {message}
          </p>
        )}
      </div>
    </form>
  );
}
