-- DEF-CROSS-06: better-auth username 插件（dist/plugins/username）在 /sign-up/email
-- 与 /update-user 路径向前端 body 注入 displayUsername 字段，Prisma user 表缺列
-- → PrismaClientValidationError: Unknown argument `displayUsername` → HTTP 500。
-- 补 nullable 列保留插件语义；回填仅填 NULL 行，可重复执行（幂等）。

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "displayUsername" TEXT;

UPDATE "user"
SET "displayUsername" = "username"
WHERE "displayUsername" IS NULL AND "username" IS NOT NULL;
