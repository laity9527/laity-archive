/**
 * 文件：src/lib/login-throttle.ts
 * 描述：账号密码登录的进程内失败限速（每账号 5 次失败后锁 60 秒）——
 *       生产第一道仍由 nginx limit_req 承担，这里只是应用被直接暴露时的兜底。
 * 作者：张磊
 * 创建日期：2026-12-02
 * 修改记录：
 * - 2026-12-02: V10 账号密码登录——新增按账号键的轻量节流，成功即清零。
 */
const WINDOW_MS = 60_000;
const MAX_FAILURES = 5;

type Bucket = { failures: number; firstAt: number; lockedUntil: number };
const buckets = new Map<string, Bucket>();

function keyOf(identifier: string) {
  return identifier.trim().toLowerCase();
}

export function isLoginLocked(identifier: string, now = Date.now()): boolean {
  const bucket = buckets.get(keyOf(identifier));
  if (!bucket) return false;
  if (bucket.lockedUntil > now) return true;
  if (now - bucket.firstAt > WINDOW_MS) {
    buckets.delete(keyOf(identifier));
    return false;
  }
  return false;
}

export function recordLoginFailure(identifier: string, now = Date.now()): void {
  const key = keyOf(identifier);
  const bucket = buckets.get(key);
  if (!bucket || now - bucket.firstAt > WINDOW_MS) {
    buckets.set(key, { failures: 1, firstAt: now, lockedUntil: 0 });
    return;
  }
  bucket.failures += 1;
  if (bucket.failures >= MAX_FAILURES) {
    bucket.lockedUntil = now + WINDOW_MS;
  }
}

export function clearLoginFailures(identifier: string): void {
  buckets.delete(keyOf(identifier));
}
