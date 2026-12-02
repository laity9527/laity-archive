/**
 * 文件：src/lib/password.ts
 * 描述：账号密码的 scrypt 哈希与校验（Node 内置 crypto，不引入新依赖）；
 *       存储格式 scrypt$<saltHex>$<hashHex>，校验用 timingSafeEqual 防时序侧信道。
 * 作者：张磊
 * 创建日期：2026-12-02
 * 修改记录：
 * - 2026-12-02: V10 账号密码登录——新增哈希/校验/强度校验纯函数，供后台建号与登录 provider 共用。
 */
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

export type PasswordIssue = "short" | "long" | null;

/** 强度口径：8–128 字符，够长但不给 bcrypt/scrypt 造成无意义的大输入 */
export function passwordIssue(password: string): PasswordIssue {
  if (password.length < 8) return "short";
  if (password.length > 128) return "long";
  return null;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(SALT_LENGTH);
  const derived = scryptSync(password, salt, KEY_LENGTH);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;

  try {
    const expected = Buffer.from(hashHex, "hex");
    if (expected.length !== KEY_LENGTH) return false;
    const actual = scryptSync(password, Buffer.from(saltHex, "hex"), KEY_LENGTH);
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
