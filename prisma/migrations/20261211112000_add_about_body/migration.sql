-- 2026-12-11 关于页正文后台可编辑：简介段落 JSON 数组，序列化存 TEXT。
-- 可空列，存量配置行无需回填；读取端回落 DEFAULT_ABOUT_PARAGRAPHS（与仓库内已裁定正文逐字一致）。
-- 不进 SITE_CONFIG_FIELDS 白名单，设置页保存不会触碰本列，由 /admin/about 独立动作写入。
ALTER TABLE "SiteConfig" ADD COLUMN "aboutBody" TEXT;
