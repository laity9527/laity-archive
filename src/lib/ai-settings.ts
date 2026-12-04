/**
 * 文件：src/lib/ai-settings.ts
 * 描述：AI 模型接口配置 DAL：后台写入 SiteConfig 三列（密钥加密），DB 优先、环境变量回落，
 *       密钥永不回显；测试连接走 OpenAI 兼容端点。无 Next 缓存装饰器，避免密钥进页面缓存。
 * 作者：张磊
 * 创建日期：2026-12-04
 * 修改记录：
 * - 2026-12-04: 初始创建（V15 后台扩展），登记折走段 ③，不动前窗口零余量防线。
 */
import { db } from "@/lib/db";
import { SITE_CONFIG_ID } from "@/lib/site-config-data";
import { decryptToken, encryptToken } from "@/lib/token-crypto";

const DEFAULT_BASE_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1";
const DEFAULT_MODEL = "qwen-plus";

/** 后台展示用的脱敏视图：密钥只露末 4 位，且明确标注来源 */
export type AiSettingsView = {
  baseUrl: string;
  modelName: string;
  apiKeyMasked: string;
  hasKey: boolean;
  source: "database" | "environment" | "none";
};

/** 供 ai-client 使用的生效配置（密钥为明文，仅服务端内存） */
export type EffectiveAiConfig = {
  apiKey: string;
  baseUrl: string;
  modelName: string;
};

function readEnv(name: string): string {
  const v = process.env[name];
  return v === undefined || v === "" ? "" : v;
}

/** 遮盖密钥：只保留末 4 位，其余用 •，长度固定不泄露真实位数 */
export function maskKey(key: string): string {
  if (!key) return "";
  const tail = key.slice(-4);
  return `${"•".repeat(8)}${tail}`;
}

/**
 * 读取生效配置。DB 里存的是密文，解密失败（换过 ENCRYPTION_KEY）时记服务端日志并回落环境变量，
 * 不让一条坏配置把 AI 帮写整条链路拖垮；密钥值本身不进日志。
 */
export async function getEffectiveAiConfig(): Promise<EffectiveAiConfig> {
  const envKey = readEnv("AI_API_KEY");
  const env: EffectiveAiConfig = {
    apiKey: envKey,
    baseUrl: readEnv("AI_API_BASE_URL") || DEFAULT_BASE_URL,
    modelName: readEnv("AI_MODEL_NAME") || DEFAULT_MODEL,
  };

  try {
    const row = await db.siteConfig.findUnique({
      where: { id: SITE_CONFIG_ID },
      select: { aiApiKey: true, aiBaseUrl: true, aiModelName: true },
    });
    if (!row) return env;

    let apiKey = envKey;
    if (row.aiApiKey) {
      try {
        apiKey = decryptToken(row.aiApiKey);
      } catch {
        console.error("[ai-settings] 数据库密钥解密失败，回落环境变量（不含密钥值）");
      }
    }

    return {
      apiKey,
      baseUrl: row.aiBaseUrl?.trim() || env.baseUrl,
      modelName: row.aiModelName?.trim() || env.modelName,
    };
  } catch {
    // CI / 构建期无库，回落到环境变量（与 getSiteConfig 的降级口径一致）
    return env;
  }
}

/** 后台展示：脱敏视图，附带配置来源，便于管理员判断该改哪一处 */
export async function getAiSettingsView(): Promise<AiSettingsView> {
  const effective = await getEffectiveAiConfig();
  let dbKeyPresent = false;

  try {
    const row = await db.siteConfig.findUnique({
      where: { id: SITE_CONFIG_ID },
      select: { aiApiKey: true },
    });
    dbKeyPresent = Boolean(row?.aiApiKey);
  } catch {
    // 无库时按环境变量口径展示，不影响后台页面渲染
  }

  return {
    baseUrl: effective.baseUrl,
    modelName: effective.modelName,
    apiKeyMasked: maskKey(effective.apiKey),
    hasKey: Boolean(effective.apiKey),
    source: dbKeyPresent ? "database" : effective.apiKey ? "environment" : "none",
  };
}

/** 保存后台配置：留空的字段不覆盖现有值（管理员常只改模型名，不想重输密钥） */
export async function saveAiSettings(input: {
  apiKey?: string;
  baseUrl?: string;
  modelName?: string;
  clearKey?: boolean;
}): Promise<void> {
  const data: { aiApiKey?: string | null; aiBaseUrl?: string | null; aiModelName?: string | null } = {};

  if (input.clearKey) {
    data.aiApiKey = null;
  } else if (input.apiKey?.trim()) {
    data.aiApiKey = encryptToken(input.apiKey.trim());
  }
  if (input.baseUrl !== undefined) data.aiBaseUrl = input.baseUrl.trim() || null;
  if (input.modelName !== undefined) data.aiModelName = input.modelName.trim() || null;

  await db.siteConfig.upsert({
    where: { id: SITE_CONFIG_ID },
    create: { id: SITE_CONFIG_ID, ...data },
    update: data,
  });
}

/**
 * 测试连接：用当前生效配置发一个最小 chat/completions 请求。
 * 返回 { ok, message }，message 不含密钥；超时与非 2xx 都转成可读错误。
 */
export async function testAiConnection(): Promise<{ ok: boolean; message: string }> {
  const config = await getEffectiveAiConfig();
  if (!config.apiKey) {
    return { ok: false, message: "尚未配置 API Key（数据库与环境变量都没有）。" };
  }

  try {
    const response = await fetch(`${config.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.modelName,
        messages: [
          { role: "system", content: "只回复 OK 两个字母，不要其他内容。" },
          { role: "user", content: "test" },
        ],
        max_tokens: 8,
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 120);
      return { ok: false, message: `端点返回 ${response.status}：${detail}` };
    }
    return { ok: true, message: `连接成功（模型 ${config.modelName}）。` };
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    return { ok: false, message: timeout ? "连接超时（15 秒）。" : "网络或端点不可达。" };
  }
}
