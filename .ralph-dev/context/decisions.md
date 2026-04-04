# Technical Decisions

## Source
- Collected during: Phase 1 Clarify (Test Coverage Session)
- Timestamp: 2026-04-04 00:18

## Decisions

### Test Framework
- Framework: **Vitest**
- Rationale: 功能丰富，与 Jest 兼容，适合统一前后端测试
- Migration: 需要将现有 Node.js Test Runner 和 Bun Test 测试迁移到 Vitest

### Test Strategy
- External services: **混合策略 (Mixed)**
- Rationale: 单元测试用 Mock，集成/E2E 用真实服务
- Benefits: 快速单元测试 + 真实集成验证

### Test DB Isolation
- Strategy: **Separate `_test` database**
- Rationale: 使用独立测试数据库，与开发数据隔离

### Visual Testing
- Tool: **Playwright screenshots**
- Rationale: 用于 E2E 视觉回归测试

### CI/CD Constraints
- Cloud access: **Full access**
- Rationale: CI 可以访问云服务进行完整 E2E 测试

### Priority Coverage
- Scope: **全部核心流程**
- Includes:
  1. Organizations (CRUD, membership, roles)
  2. Tasks (CRUD, claiming, CP rewards)
  3. Admin/Super Admin (user management, badges, system config)
  4. Events (CRUD, orders, registrations - enhance existing)
  5. Projects (CRUD, voting - enhance existing)
  6. Posts (feed, comments - enhance existing)

### Test Types Required
1. **Unit Tests** - 业务逻辑、工具函数、策略类
2. **Integration Tests** - API 路由、数据库操作
3. **E2E Tests** - 完整用户流程（Playwright）
