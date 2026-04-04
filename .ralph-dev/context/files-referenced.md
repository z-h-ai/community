# Referenced Files Index

## Test Frameworks Detected

### Playwright (E2E)
- `apps/web/playwright.config.ts` - E2E test configuration
- `apps/web/tests/navigation.spec.ts` - Navigation E2E test

### Node.js Test Runner (Unit/Integration)
- `apps/web/src/server/routes/__tests__/posts-feed-query.test.ts`
- `apps/web/src/server/routes/__tests__/projects-update-schema.test.ts`
- `apps/web/src/server/routes/user/__tests__/privacy-settings.test.ts`
- `packages/lib-server/src/services/__tests__/event-communication-content.test.ts`
- `packages/lib-server/src/services/__tests__/event-communication-recipients.test.ts`

### Bun Test Runner
- `packages/lib-server/src/events/__tests__/event-orders.test.ts`
- `packages/lib-server/src/events/__tests__/event-orders-lifecycle.test.ts`
- `packages/lib-server/src/events/__tests__/event-registrations-inventory.test.ts`

### Vitest
- `packages/lib-shared/src/payments/__tests__/wechat-payment.test.ts`

## Core Routers (Need Test Coverage)

### High Priority - No Tests
- `apps/web/src/server/routes/organizations/router.ts` (75KB) - Organizations CRUD, membership, roles
- `apps/web/src/server/routes/tasks.ts` (19KB) - Task management, claiming, CP rewards
- `apps/web/src/server/routes/super-admin.ts` (33KB) - Admin operations, user management
- `apps/web/src/server/routes/admin/*.ts` - Admin sub-routes

### Medium Priority - Partial Tests
- `apps/web/src/server/routes/events.ts` (70KB) - Events CRUD, orders, registrations (has some tests)
- `apps/web/src/server/routes/projects.ts` (35KB) - Projects CRUD, voting (has schema test only)
- `apps/web/src/server/routes/posts.ts` - Posts, feed queries (has feed query test)

### Low Priority - Has Tests
- `apps/web/src/server/routes/auth.ts` - Authentication (has component tests)
- `apps/web/src/server/routes/user/` - User settings (has privacy test)

## Feature Modules (Need Test Coverage)
- `apps/web/src/features/notifications/` - No tests
- `packages/lib-server/src/content-moderation/` - No tests
- `apps/web/src/features/hackathon/` - Partial via event-submissions

## Shared Packages (Need Test Coverage)
- `packages/lib-server/src/database/prisma/` - Has read-retry test only
- `packages/lib-shared/src/utils/` - Has phone-format test only
