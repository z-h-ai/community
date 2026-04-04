# 智回社区 - 核心流程测试覆盖 PRD

## Context Index (CRITICAL - Read These First After Compression)

> **Recovery Instructions**: If context was compressed, read these files in order:

| Priority | File | Contains |
|----------|------|----------|
| 1 | `.ralph-dev/context/user-intent.md` | 用户原始需求 |
| 2 | `.ralph-dev/context/files-referenced.md` | 所有文件路径和测试现状 |
| 3 | `.ralph-dev/context/decisions.md` | 技术决策和策略 |

---

## 1. Project Overview

### Goals
为智回社区项目的核心业务流程补充完整的测试覆盖，确保代码质量和业务逻辑正确性。

### Scope
- **In Scope**: Organizations, Tasks, Admin, Events, Projects, Posts 六大核心模块
- **Out of Scope**: 前端组件测试（已有部分覆盖）、UI 视觉测试

### Constraints
- 测试框架统一使用 Vitest
- E2E 测试使用 Playwright
- 单元测试 Mock 外部服务，集成/E2E 使用真实测试数据库

---

## 2. Technical Stack

| Component | Technology |
|-----------|------------|
| Test Framework | Vitest |
| E2E Framework | Playwright |
| Database | PostgreSQL (test database) |
| Mocking | Vitest mock functions |
| Coverage Target | 80%+ for core routers |

---

## 3. Current Test Coverage Status

### Has Tests (Keep/Enhance)
| Module | Test File | Coverage |
|--------|-----------|----------|
| Events | `event-orders.test.ts` | Order lifecycle |
| Events | `event-registrations-inventory.test.ts` | Inventory management |
| Posts | `posts-feed-query.test.ts` | Feed query |
| Projects | `projects-update-schema.test.ts` | Schema validation |
| Auth | `privacy-settings.test.ts` | Privacy settings |
| Payments | `wechat-payment.test.ts` | WeChat Pay |

### No Tests (Priority)
| Module | Router File | Size | Features |
|--------|-------------|------|----------|
| **Organizations** | `organizations/router.ts` | 75KB | CRUD, membership, roles, invitations |
| **Tasks** | `tasks.ts` | 19KB | CRUD, claiming, CP rewards |
| **Admin** | `super-admin.ts` | 33KB | User management, badges, system config |

---

## 4. Test Coverage Requirements

### 4.1 Organizations Module
**Router**: `apps/web/src/server/routes/organizations/router.ts`

**Test Cases Required**:
- [ ] Organization CRUD operations
- [ ] Membership management (join, leave, role changes)
- [ ] Role-based access control
- [ ] Organization invitations
- [ ] Organization settings update
- [ ] Organization discovery and search

### 4.2 Tasks Module
**Router**: `apps/web/src/server/routes/tasks.ts`

**Test Cases Required**:
- [ ] Task CRUD operations
- [ ] Task claiming workflow
- [ ] Task submission and review
- [ ] CP rewards calculation
- [ ] Task status transitions
- [ ] Task assignment

### 4.3 Admin Module
**Router**: `apps/web/src/server/routes/super-admin.ts`

**Test Cases Required**:
- [ ] User management (ban, unban, role changes)
- [ ] Badge management
- [ ] System configuration
- [ ] Dashboard stats
- [ ] Contribution review
- [ ] Email campaign management

### 4.4 Events Module (Enhance)
**Router**: `apps/web/src/server/routes/events.ts`

**Additional Test Cases**:
- [ ] Event CRUD with all fields
- [ ] Ticket types management
- [ ] Check-in system
- [ ] Volunteer management
- [ ] Photo management
- [ ] Event feedback

### 4.5 Projects Module (Enhance)
**Router**: `apps/web/src/server/routes/projects.ts`

**Additional Test Cases**:
- [ ] Project CRUD with all fields
- [ ] Project voting system
- [ ] Project comments
- [ ] Project bookmarks
- [ ] Project completion tracking

### 4.6 Posts Module (Enhance)
**Router**: `apps/web/src/server/routes/posts.ts`

**Additional Test Cases**:
- [ ] Post CRUD with all channels
- [ ] Post likes and comments
- [ ] Post linked to events/projects
- [ ] Post visibility rules

---

## 5. E2E Test Requirements

### User Flows to Cover
1. **Organization Flow**
   - Create organization → Invite members → Manage roles

2. **Task Flow**
   - Create task → Claim task → Submit → Review → Reward

3. **Admin Flow**
   - Login as admin → Manage users → Review contributions

4. **Event Flow**
   - Create event → Register → Pay → Check-in

5. **Project Flow**
   - Submit project → Vote → View results

---

## 6. User Stories

### Epic 1: Test Infrastructure Setup
- As a developer, I want Vitest configured for all test types
- As a developer, I want test database isolation
- As a developer, I want mock utilities for common services

### Epic 2: Organizations Tests
- As a developer, I want organization router fully tested
- As a developer, I want membership logic verified

### Epic 3: Tasks Tests
- As a developer, I want task router fully tested
- As a developer, I want CP reward calculations verified

### Epic 4: Admin Tests
- As a developer, I want admin router fully tested
- As a developer, I want permission checks verified

### Epic 5: E2E Coverage
- As a developer, I want critical user flows tested end-to-end

---

## 7. Non-Functional Requirements

### Performance
- Unit tests should complete in < 10 seconds
- Integration tests should complete in < 60 seconds
- E2E tests should complete in < 5 minutes

### Coverage Target
- Core routers: 80%+ line coverage
- Business logic: 90%+ line coverage
- E2E: All critical user flows

---

## 8. Technical Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Test Framework | Vitest | Jest-compatible, fast, unified |
| External Services | Mixed | Mock for unit, real for integration |
| Test DB | Separate `_test` DB | Isolation from dev data |
| Visual Testing | Playwright screenshots | Consistent with existing E2E |
| Priority Scope | All core flows | Comprehensive coverage |

---

## Appendix A: File Structure

```
apps/web/src/server/routes/
├── __tests__/
│   ├── organizations.test.ts      # NEW
│   ├── tasks.test.ts              # NEW
│   ├── super-admin.test.ts        # NEW
│   ├── events.test.ts             # ENHANCE
│   ├── projects.test.ts           # ENHANCE
│   └── posts.test.ts              # ENHANCE
│
apps/web/tests/
├── organizations.spec.ts          # NEW E2E
├── tasks.spec.ts                  # NEW E2E
├── admin.spec.ts                  # NEW E2E
└── navigation.spec.ts             # EXISTING
```

---

## Appendix B: User Intent Record

> **Source**: `.ralph-dev/context/user-intent.md`

Original Request:
> 给现在的核心流程补充测试，覆盖完整的。

---

## Appendix C: Referenced Files

> **Source**: `.ralph-dev/context/files-referenced.md`

See full list in `.ralph-dev/context/files-referenced.md`
