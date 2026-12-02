-- V10 账号密码登录与角色权限：全部为可空/带默认的新列，存量行零改写即可升级
ALTER TABLE "User" ADD COLUMN "passwordHash" TEXT;
ALTER TABLE "User" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'EDITOR';
ALTER TABLE "User" ADD COLUMN "company" TEXT;
ALTER TABLE "User" ADD COLUMN "phone" TEXT;
ALTER TABLE "User" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;

-- 存量账号（站主与既有管理员）升级为 OWNER，保证升级后仍可管理全部功能；
-- 之后在后台新建的账号才走默认 EDITOR。
UPDATE "User" SET "role" = 'OWNER';
