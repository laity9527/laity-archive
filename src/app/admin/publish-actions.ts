/**
 * 文件：src/app/admin/publish-actions.ts
 * 描述：发布中心写入闭环（批次2）——逐条上架/下架 Server Actions。
 *       服务端首行 requireAdminSession("content:write") 二次鉴权（越权直调跳 denied，不靠前端隐藏按钮）；
 *       只收 batchKey（kind:id）不收正文，项目类型无独立发布动作一律 UNSUPPORTED；
 *       逐条复用现有写路径（实践 publishLog/unpublishLog 闸门原样生效；服务/FAQ setXxxEnabled），
 *       部分成功不整体回滚，成功项各记一条审计（FR-06：log.publish/log.unpublish + meta.from=publish-center，
 *       只记元数据不记正文/token/密钥）。
 * 作者：张磊
 * 创建日期：2026-12-10
 * 修改记录：
 * - 2026-12-10: 批次2 写入闭环创建——逐条上架/下架、部分成功回执、服务端鉴权与审计来源标记。
 */
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/auth";
import { recordAudit } from "@/lib/audit";
import { publishLog, unpublishLog, type PublishLogResult } from "@/lib/publish";
import { setServiceEnabled } from "@/lib/service-admin";
import { setFaqEnabled } from "@/lib/faq-admin";
import {
  errorLabel,
  isWritableKind,
  parseBatchKey,
  type BatchEntry,
} from "@/lib/publish-center-core";

/** 单次批次上限：防误操作一次性提交过多条目，超出部分计为失败项（不静默丢弃） */
const MAX_BATCH = 50;

export type BatchItemResult = {
  key: string;
  title: string;
  ok: boolean;
  /** 成功时为 undefined；失败时为可读原因（已映射错误码） */
  reason?: string;
  code?: string;
};

export type BatchResult = {
  ok: boolean;
  action: "publish" | "unpublish";
  total: number;
  succeeded: number;
  failed: number;
  items: BatchItemResult[];
};

/** 确认条目的展示信息：由页面序列化随表单提交，只用于回执定位，不参与写判定 */
export type ConfirmItem = { key: string; title: string; excerpt: string };

type BatchInput = { key: string; entry: BatchEntry | null };
type WriteOutcome = { ok: true; hash?: string } | { ok: false; code: string };

/**
 * 从 FormData 读取勾选的批次键与展示信息。
 * 展示信息解析失败不影响写判定：回执退而用 key 定位该条，不吞掉整个批次。
 * 重复键去重、保持首次出现顺序；非法键保留原 key 占位，让失败项对得上勾选项数。
 */
function readBatch(formData: FormData): { inputs: BatchInput[]; titles: Map<string, ConfirmItem> } {
  const keys = formData
    .getAll("key")
    .filter((value): value is string => typeof value === "string");
  const titles = new Map<string, ConfirmItem>();

  for (const raw of formData.getAll("item")) {
    if (typeof raw !== "string") continue;
    try {
      const item = JSON.parse(raw) as ConfirmItem;
      if (item && typeof item.key === "string" && typeof item.title === "string") {
        titles.set(item.key, {
          key: item.key,
          title: item.title,
          excerpt: typeof item.excerpt === "string" ? item.excerpt : "",
        });
      }
    } catch {
      // 展示信息损坏只影响回执可读性，不影响写路径
    }
  }

  const seen = new Set<string>();
  const inputs: BatchInput[] = [];
  for (const key of keys) {
    if (seen.has(key)) continue;
    seen.add(key);
    inputs.push({ key, entry: parseBatchKey(key) });
  }
  return { inputs, titles };
}

/** 单条上架：只按 kind 分流到既有写路径；未知/不可写类型返回 UNSUPPORTED */
async function publishOne(entry: BatchEntry, userId: string): Promise<WriteOutcome> {
  if (!isWritableKind(entry.kind)) return { ok: false, code: "UNSUPPORTED" };

  switch (entry.kind) {
    case "trace": {
      const result: PublishLogResult = await publishLog(entry.id, userId, {
        // 敏感确认须在编辑页处理；批量上架不提供"强制确认"开关，命中 LOG_003 就按闸门失败返回
        sensitiveConfirmed: false,
      });
      return result.ok ? { ok: true, hash: result.contentHash } : { ok: false, code: result.code };
    }
    case "service": {
      const result = await setServiceEnabled(entry.id, true, userId);
      return result.ok ? { ok: true } : { ok: false, code: result.code };
    }
    case "faq": {
      const result = await setFaqEnabled(entry.id, true, userId);
      return result.ok ? { ok: true } : { ok: false, code: result.code };
    }
  }
}

/** 单条下架：与上架同一分流，复用 unpublishLog / setXxxEnabled(false) */
async function unpublishOne(entry: BatchEntry, userId: string): Promise<WriteOutcome> {
  if (!isWritableKind(entry.kind)) return { ok: false, code: "UNSUPPORTED" };

  switch (entry.kind) {
    case "trace": {
      const result = await unpublishLog(entry.id, userId);
      return result.ok ? { ok: true } : { ok: false, code: result.code };
    }
    case "service": {
      const result = await setServiceEnabled(entry.id, false, userId);
      return result.ok ? { ok: true } : { ok: false, code: result.code };
    }
    case "faq": {
      const result = await setFaqEnabled(entry.id, false, userId);
      return result.ok ? { ok: true } : { ok: false, code: result.code };
    }
  }
}

/**
 * 公共批次执行器：逐条处理、逐条记审计，任一失败不阻断其余条目。
 * 鉴权由各导出动作首行完成（admin-action-guards 铁律：动作第一条语句必须是 requireAdminSession），
 * 这里只接收已鉴权的 userId，不再自行鉴权，避免"公共函数挡住、导出动作没挡"的结构断层。
 */
async function runBatch(
  formData: FormData,
  action: "publish" | "unpublish",
  userId: string,
): Promise<BatchResult> {
  const { inputs, titles } = readBatch(formData);
  const items: BatchItemResult[] = [];

  for (const { key, entry } of inputs) {
    const display = titles.get(key);
    const title = display?.title ?? key;

    // 超出上限的条目计为失败项，不静默丢弃
    if (items.length >= MAX_BATCH) {
      items.push({ key, title, ok: false, code: "BATCH_LIMIT", reason: `单次最多处理 ${MAX_BATCH} 条` });
      continue;
    }

    if (!entry) {
      items.push({ key, title, ok: false, code: "INVALID_KEY", reason: errorLabel("INVALID_KEY") });
      continue;
    }

    try {
      const outcome = action === "publish"
        ? await publishOne(entry, userId)
        : await unpublishOne(entry, userId);

      if (outcome.ok) {
        // FR-06：action 统一沿用 log.publish / log.unpublish，targetType 记实际类型；
        // meta 只记来源 + 实践摘要前 8 位，不含正文、token、密钥
        await recordAudit({
          actorId: userId,
          action: action === "publish" ? "log.publish" : "log.unpublish",
          targetType: entry.kind,
          targetId: entry.id,
          meta: {
            from: "publish-center",
            ...(outcome.hash ? { hash: outcome.hash.slice(0, 8) } : {}),
          },
        });
        items.push({ key, title, ok: true });
      } else {
        items.push({ key, title, ok: false, code: outcome.code, reason: errorLabel(outcome.code) });
      }
    } catch (error) {
      // 单条异常不炸整批：记录该条失败，其余继续；错误细节写服务端日志，不回显给前端
      console.error("PUBLISH_CENTER_ITEM_FAILED", action, entry.kind, error instanceof Error ? error.message : String(error));
      items.push({ key, title, ok: false, code: "EXCEPTION", reason: "该条处理异常，请重试" });
    }
  }

  revalidatePath("/admin/publish");
  revalidatePath("/admin");

  const succeeded = items.filter((item) => item.ok).length;
  return {
    ok: succeeded > 0,
    action,
    total: items.length,
    succeeded,
    failed: items.length - succeeded,
    items,
  };
}

export async function publishItemsAction(formData: FormData): Promise<BatchResult> {
  // 服务端二次鉴权：无 content:write 由 requireAdminSession 直接跳 denied，越权直调被拒
  const session = await requireAdminSession("content:write");
  if (!session) redirect("/admin?denied=1");

  return runBatch(formData, "publish", session.userId);
}

export async function unpublishItemsAction(formData: FormData): Promise<BatchResult> {
  const session = await requireAdminSession("content:write");
  if (!session) redirect("/admin?denied=1");

  return runBatch(formData, "unpublish", session.userId);
}
