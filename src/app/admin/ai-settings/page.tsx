/**
 * 文件：src/app/admin/ai-settings/page.tsx
 * 描述：后台「AI 模型接口」配置页：可视化编辑 API Key / 端点 / 模型名，脱敏展示当前生效值，
 *       一键测试连接；密钥 AES-256-GCM 加密落库，永不回显明文。复用统一页面头与既有令牌类。
 * 作者：张磊
 * 创建日期：2026-12-04
 * 修改记录：
 * - 2026-12-04: 初始创建（V15 后台扩展），登记折走段 ③。
 * - 2026-12-08: T11 拒绝事件写审计——权限拒绝分支在 redirect 前写一条 permission.denied；判据与跳转未动。
 */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireAdminSession } from "@/auth";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { hasPermission } from "@/lib/permissions";
import { recordPermissionDenial } from "@/lib/permission-audit";
import { getAiSettingsView } from "@/lib/ai-settings";
import { saveAiSettingsAction, testAiConnectionAction } from "@/app/admin/ai-settings-actions";

export const metadata: Metadata = { title: "AI 模型接口", robots: { index: false, follow: false } };
export const instant = false;

type Props = { searchParams: Promise<{ status?: string | string[] }> };

function pick(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

const SOURCE_LABEL: Record<string, string> = {
  database: "后台配置（数据库）",
  environment: "环境变量",
  none: "未配置",
};

export default async function AdminAiSettingsPage({ searchParams }: Props) {
  await connection();
  const session = await requireAdminSession();
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Fai-settings");
  if (!hasPermission(session.role, "settings:write")) {
    await recordPermissionDenial(session, "settings:write", "page", "/admin/ai-settings");
    redirect("/admin?denied=1");
  }

  const rawStatus = pick((await searchParams).status) ?? "";
  const view = await getAiSettingsView();

  const status = rawStatus.split(":")[0];
  const detail = rawStatus.includes(":") ? rawStatus.slice(rawStatus.indexOf(":") + 1) : "";
  const alert =
    status === "saved"
      ? { tone: "ok", text: "AI 接口配置已保存，生成草稿时立即生效。" }
      : status === "test_ok"
        ? { tone: "ok", text: detail || "连接成功。" }
        : status === "test_fail"
          ? { tone: "err", text: `连接失败：${detail || "请检查配置。"}` }
          : status === "URL_INVALID"
            ? { tone: "err", text: "端点地址需以 http:// 或 https:// 开头。" }
            : status === "MODEL_INVALID"
              ? { tone: "err", text: "模型名过长。" }
              : null;

  return (
    <>
      <AdminPageHeader
        domain="INTEGRATION · 系统"
        title="AI 模型接口"
        description="配置 AI 帮写所调用的模型端点与密钥。密钥加密保存、不回显；修改后立即生效，无需重启服务。"
        actions={<Link href="/admin/settings" className="ui-btn ui-btn--quiet">站点设置</Link>}
      />

      {alert && (
        <p role={alert.tone === "ok" ? "status" : "alert"} className="ui-alert mt-6">
          {alert.text}
        </p>
      )}

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0">
          <section className="ui-panel p-5">
            <p className="ui-panel-title">连接配置</p>
            <p className="mt-2 max-w-[68ch] font-sans text-xs leading-relaxed text-ink-soft">
              兼容 OpenAI Chat Completions 协议的端点均可接入（如 DashScope、OpenAI、自建网关）。
              留空的字段回落到环境变量或内置默认值； API Key 留空表示不改动当前密钥。
            </p>

            <form action={saveAiSettingsAction} className="ui-form-grid mt-5 max-w-[680px]">
              <label className="ui-field" htmlFor="ai-base-url">
                <span className="ui-field-label">接口地址（Base URL）</span>
                <input
                  id="ai-base-url"
                  name="baseUrl"
                  type="url"
                  defaultValue={view.baseUrl}
                  placeholder="https://dashscope.aliyuncs.com/compatible-mode/v1"
                  maxLength={200}
                  className="ui-input"
                />
                <span className="mt-1 font-sans text-xs text-ink-soft">
                  不含 /chat/completions 后缀，由程序自动拼接。
                </span>
              </label>

              <label className="ui-field" htmlFor="ai-model">
                <span className="ui-field-label">模型名</span>
                <input
                  id="ai-model"
                  name="modelName"
                  defaultValue={view.modelName}
                  placeholder="qwen-plus"
                  maxLength={80}
                  className="ui-input"
                />
              </label>

              <label className="ui-field" htmlFor="ai-key">
                <span className="ui-field-label">API Key</span>
                <input
                  id="ai-key"
                  name="apiKey"
                  type="password"
                  autoComplete="off"
                  placeholder={view.hasKey ? `当前已配置 ${view.apiKeyMasked}，留空不改动` : "粘贴新的 API Key"}
                  maxLength={300}
                  className="ui-input"
                />
                <span className="mt-1 font-sans text-xs text-ink-soft">
                  密钥经 AES-256-GCM 加密后存库，任何页面都不回显明文。
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-4">
                <button type="submit" className="ui-btn ui-btn--primary">保存配置</button>
              </div>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-hairline pt-5">
              <form action={testAiConnectionAction}>
                <button type="submit" className="ui-btn">测试连接</button>
              </form>
              {view.hasKey && (
                <form action={saveAiSettingsAction} className="flex items-center gap-3">
                  <input type="hidden" name="clearKey" value="1" />
                  <label className="flex items-center gap-1 font-sans text-xs text-ink-soft">
                    <input type="checkbox" name="confirmClear" required /> 确认清除密钥
                  </label>
                  <button type="submit" className="ui-btn">清除密钥</button>
                </form>
              )}
            </div>
            <p className="mt-3 font-sans text-xs leading-relaxed text-ink-soft">
              清除后 AI 帮写会回落到环境变量（若已配置），否则不可用。清除是不可撤销操作，请先确认。
            </p>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="ui-panel p-4">
            <p className="ui-panel-title">当前生效状态</p>
            <dl className="mt-4 space-y-3">
              <div>
                <dt className="font-sans text-xs text-ink-soft">配置来源</dt>
                <dd className="mt-1 font-sans text-xs text-ink">{SOURCE_LABEL[view.source] ?? view.source}</dd>
              </div>
              <div>
                <dt className="font-sans text-xs text-ink-soft">接口地址</dt>
                <dd className="mt-1 break-all font-mono text-xs text-ink">{view.baseUrl}</dd>
              </div>
              <div>
                <dt className="font-sans text-xs text-ink-soft">模型</dt>
                <dd className="mt-1 font-mono text-xs text-ink">{view.modelName}</dd>
              </div>
              <div>
                <dt className="font-sans text-xs text-ink-soft">密钥</dt>
                <dd className="mt-1 font-mono text-xs text-ink">
                  {view.hasKey ? `${view.apiKeyMasked}（来自${SOURCE_LABEL[view.source] ?? view.source}）` : "未配置"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="ui-panel p-4">
            <p className="ui-panel-title">使用说明</p>
            <ul className="mt-3 space-y-2 font-sans text-xs leading-relaxed text-ink-soft">
              <li>保存后，新建/编辑实践页的「AI 帮写」立即使用这里的配置。</li>
              <li>后台配置优先级高于环境变量，便于不重启服务即可切换模型。</li>
              <li>测试连接只发一条最小请求，不产生草稿、不改变任何内容。</li>
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
