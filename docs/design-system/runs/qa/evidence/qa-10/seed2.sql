-- 5) events（orgA 4 个状态 + orgC 无活动空集合对照）
INSERT INTO "event" (id, title, "organizerId", type, status, "startTime", "endTime", "organizationId", "maxAttendees", featured, "isOnline", address, "shortDescription", "createdAt", "updatedAt")
SELECT 'ev_qa10_pub',   '千机冬季共创马拉松', u.id, 'HACKATHON'::"EventType", 'PUBLISHED'::"EventStatus", now()+interval '7 days',  now()+interval '9 days',  'org_qa10_makers', 100, true,  false, '杭州市西湖区', '两天一夜硬件共创', now(), now()
FROM "user" u WHERE u.email='lin-qa10@example.test'
UNION ALL
SELECT 'ev_qa10_done',  '千机秋季开源日',     u.id, 'MEETUP'::"EventType",    'COMPLETED'::"EventStatus", now()-interval '25 days', now()-interval '25 days'+interval '8 hours', 'org_qa10_makers', 80, false, false, '杭州市西湖区', '已结束的秋季聚会', now(), now()
FROM "user" u WHERE u.email='lin-qa10@example.test'
UNION ALL
SELECT 'ev_qa10_draft', '千机春季工作坊（草稿）', u.id, 'MEETUP'::"EventType", 'DRAFT'::"EventStatus", now()+interval '30 days', now()+interval '30 days'+interval '4 hours', 'org_qa10_makers', 40, false, false, '线上', '尚未发布', now(), now()
FROM "user" u WHERE u.email='lin-qa10@example.test'
UNION ALL
SELECT 'ev_qa10_cancel','千机夏季市集（已取消）', u.id, 'MEETUP'::"EventType", 'CANCELLED'::"EventStatus", now()+interval '14 days', now()+interval '14 days'+interval '6 hours', 'org_qa10_makers', 60, false, false, '杭州市拱墅区', '因场地原因取消', now(), now()
FROM "user" u WHERE u.email='lin-qa10@example.test';

-- 6) registrations：ev1 × 30 访客（APPROVED）；ev2 × 8（4 名成员 + 4 访客）
INSERT INTO "event_registration" (id, "eventId", "userId", status, "registeredAt")
SELECT 'reg_qa10_e1_'||lpad(i::text,2,'0'), 'ev_qa10_pub', 'usr_qa10_g'||lpad(i::text,2,'0'), 'APPROVED'::"RegistrationStatus", now()-interval '10 days'
FROM generate_series(1,30) AS i
UNION ALL
SELECT 'reg_qa10_e2_'||lpad(i::text,2,'0'), 'ev_qa10_done', u.id, 'APPROVED'::"RegistrationStatus", now()-interval '30 days' FROM "user" u WHERE u.email IN ('lin-qa10@example.test','sun-qa10@example.test','zhou-qa10@example.test','he-qa10@example.test')
UNION ALL
SELECT 'reg_qa10_e2g'||lpad(i::text,2,'0'), 'ev_qa10_done', 'usr_qa10_g'||lpad(i::text,2,'0'), 'APPROVED'::"RegistrationStatus", now()-interval '30 days' FROM generate_series(1,4) AS i;

-- 7) contributions（orgA：4 APPROVED 四类 + 1 PENDING + 1 REJECTED；KPI=175）
INSERT INTO "contribution" (id, "userId", type, category, description, "cpValue", "isAutomatic", status, "organizationId", "createdAt")
SELECT 'con_qa10_1', u.id, 'EVENT_ORGANIZATION'::"ContributionType",  '活动', '组织千机秋季开源日', 80, true,  'APPROVED'::"ContributionStatus", 'org_qa10_makers', now()-interval '20 days' FROM "user" u WHERE u.email='lin-qa10@example.test'
UNION ALL SELECT 'con_qa10_2', u.id, 'CONTENT_CREATION'::"ContributionType",   '内容', '撰写共创回顾长文',   45, false, 'APPROVED'::"ContributionStatus", 'org_qa10_makers', now()-interval '15 days' FROM "user" u WHERE u.email='sun-qa10@example.test'
UNION ALL SELECT 'con_qa10_3', u.id, 'COMMUNITY_BUILDING'::"ContributionType", '社区', '引荐两家赞助商',     30, false, 'APPROVED'::"ContributionStatus", 'org_qa10_makers', now()-interval '8 days'  FROM "user" u WHERE u.email='zhou-qa10@example.test'
UNION ALL SELECT 'con_qa10_4', u.id, 'EVENT_CHECKIN'::"ContributionType",      '活动', '签到共创马拉松筹备会', 20, true, 'APPROVED'::"ContributionStatus", 'org_qa10_makers', now()-interval '3 days'  FROM "user" u WHERE u.email='he-qa10@example.test'
UNION ALL SELECT 'con_qa10_5', u.id, 'COMMUNITY_SERVICE'::"ContributionType",  '社区', '整理器材库（待审核）', 10, false, 'PENDING'::"ContributionStatus",  'org_qa10_makers', now()-interval '1 days'  FROM "user" u WHERE u.email='zhou-qa10@example.test'
UNION ALL SELECT 'con_qa10_6', u.id, 'COMMENT_CREATION'::"ContributionType",   '内容', '重复灌水（已拒绝）',   5, false, 'REJECTED'::"ContributionStatus", 'org_qa10_makers', now()-interval '2 days'  FROM "user" u WHERE u.email='he-qa10@example.test';

-- 8) application（shen → orgA PENDING：P095「已提交」分支 + P060 申请审批数据）
INSERT INTO "organization_application" (id, "organizationId", "userId", reason, status, "submittedAt", "createdAt", "updatedAt")
SELECT 'app_qa10_1', 'org_qa10_makers', u.id, '希望参与千机工坊的硬件共创项目', 'PENDING', now()-interval '5 days', now()-interval '5 days', now()-interval '5 days'
FROM "user" u WHERE u.email='shen-qa10@example.test';

-- 9) invitations（orgA，inviter=lin）
--    inv-pending：定向 inv 用户（in-app）→ P051 可反应态 + P050 缺资料表单
--    inv-expired：链接式无定向，已过期 → P051 过期 warn 条
--    inv-rejected：定向 inv 用户已拒绝 → P051 终态 muted
INSERT INTO "invitation" (id, "organizationId", email, role, status, "expiresAt", "inviterId", "targetUserId", metadata, "createdAt", "updatedAt")
SELECT 'inv_qa10_pending',  'org_qa10_makers', 'inv-qa10@example.test',  'member', 'pending',  now()+interval '7 days',  l.id, t.id, '{"linkType":"in-app"}'::jsonb, now()-interval '2 days', now()-interval '2 days'
FROM "user" l, "user" t WHERE l.email='lin-qa10@example.test' AND t.email='inv-qa10@example.test'
UNION ALL
SELECT 'inv_qa10_expired',  'org_qa10_makers', 'ghost-qa10@example.test', 'member', 'pending',  now()-interval '2 days',  l.id, NULL, '{"linkType":"link"}'::jsonb,  now()-interval '10 days', now()-interval '10 days'
FROM "user" l WHERE l.email='lin-qa10@example.test'
UNION ALL
SELECT 'inv_qa10_rejected', 'org_qa10_makers', 'inv-qa10@example.test',  'member', 'rejected', now()+interval '7 days',  l.id, t.id, '{"linkType":"in-app"}'::jsonb, now()-interval '9 days', now()-interval '8 days'
FROM "user" l, "user" t WHERE l.email='lin-qa10@example.test' AND t.email='inv-qa10@example.test';
