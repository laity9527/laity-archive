-- V7 前台外观配置：后台可编辑的导航/首页区块/页脚/强调色/公告，序列化 JSON 存 TEXT。
-- 可空列，存量配置行无需回填；读取端回落 DEFAULT_APPEARANCE。
ALTER TABLE "SiteConfig" ADD COLUMN "appearance" TEXT;
