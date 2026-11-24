/**
 * 文件：src/lib/canonical-hash-server.ts
 * 描述：V5 P0 crypto拆分 · 服务端哈希计算，禁止客户端组件导入；承接 v1 冻结口径与 v2 规范化 SHA-256
 * 作者：张磊
 * 创建日期：2026-11-24
 * 修改记录：
 * - 2026-11-24: 初始创建。从 canonical-hash.ts 移出 computeContentHashV1/V2，独占 node:crypto 与
 *               content-hash.ts 依赖；签名、规范化顺序、UTF-8 与小写十六进制输出均保持不变
 */
import { createHash } from "node:crypto";
import { computeContentHash } from "./content-hash.ts";
import { normalizeContent } from "./canonical-hash.ts";

// 仅服务端脚本、服务端 Action、迁移脚本、发布链路使用；客户端组件不得导入本模块。

/** v1 原口径（D5）：直接委托 content-hash.ts，历史版本行复核永远用它，口径冻结 */
export function computeContentHashV1(
  title: string,
  beforeContent: string,
  afterContent?: string | null,
): string {
  return computeContentHash(title, beforeContent, afterContent);
}

/** v2 规范化口径：正文先规范化再按 title + "\n" + before + "\n" + after 拼接，UTF-8 小写十六进制 */
export function computeContentHashV2(
  title: string,
  beforeContent: string,
  afterContent?: string | null,
): string {
  return createHash("sha256")
    .update(
      `${title}\n${normalizeContent(beforeContent)}\n${normalizeContent(afterContent ?? "")}`,
      "utf8",
    )
    .digest("hex");
}
