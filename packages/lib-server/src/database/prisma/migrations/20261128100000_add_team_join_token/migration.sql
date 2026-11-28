-- TEAM-QR-01: 队伍二维码邀请入队。
-- event_project_submission 增加 teamJoinToken：扫码入队令牌（base64url 随机串）。
-- NULL = 未创建 / 已关闭邀请。提交 id 公开出现在 URL 中，不能当令牌用，故独立一列随机值。
-- 可重复执行（幂等）：生产无 prisma migrate deploy 步骤，apps/web/src/instrumentation.ts
-- 在应用启动时逐字执行同一段 DDL（apps/web/src/__tests__/instrumentation.test.ts 逐句比对）。

ALTER TABLE "event_project_submission" ADD COLUMN IF NOT EXISTS "teamJoinToken" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "event_project_submission_teamJoinToken_key" ON "event_project_submission"("teamJoinToken");
