-- add-event-submission-showcase §8：活动作品提交的网页快照（提交时在浏览器里
-- 截取或上传的作品页面截图）。快照属于当次提交的展示内容，挂在
-- event_project_submission 上，5 列均可空，NULL = 没有快照，不影响现有数据。
-- 可重复执行（幂等）：生产无 prisma migrate deploy 步骤，apps/web/src/instrumentation.ts
-- 在应用启动时逐字执行同一段 DDL（apps/web/src/__tests__/instrumentation.test.ts 逐句比对）。

ALTER TABLE "event_project_submission" ADD COLUMN IF NOT EXISTS "pageSnapshotUrl" TEXT, ADD COLUMN IF NOT EXISTS "pageSnapshotCapturedAt" TIMESTAMP(3), ADD COLUMN IF NOT EXISTS "pageSnapshotWidth" INTEGER, ADD COLUMN IF NOT EXISTS "pageSnapshotHeight" INTEGER, ADD COLUMN IF NOT EXISTS "pageSnapshotSource" TEXT;
