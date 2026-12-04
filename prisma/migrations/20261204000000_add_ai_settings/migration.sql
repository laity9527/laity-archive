-- V15 后台扩展：AI 模型接口后台可配。三列皆可空：
--   aiApiKey 存 AES-256-GCM 密文（复用 token-crypto.ts，密钥来自 ENCRYPTION_KEY）；
--   aiBaseUrl / aiModelName 留空时回落 ai-client.ts 的默认值。
-- 存量配置行无需回填，读取端先查 DB、查不到再回落环境变量，CI 无库构建同样不受影响。
ALTER TABLE "SiteConfig" ADD COLUMN "aiApiKey" TEXT;
ALTER TABLE "SiteConfig" ADD COLUMN "aiBaseUrl" TEXT;
ALTER TABLE "SiteConfig" ADD COLUMN "aiModelName" TEXT;
