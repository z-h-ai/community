# Repository Guidelines

## Project Structure & Module Organization
- `apps/web/` is the Next.js App Router app. Key areas: `src/app` (routes), `src/modules` (feature modules), `src/features` (domain features), `src/server` (Hono API logic), `content/` (MDX), and `public/` (static assets).
- `packages/` contains shared workspace packages: `config` (feature flags/settings), `lib` (Prisma schema, auth, i18n), and `ui` (shared components).
- `docs/` and `devdocs/` hold documentation; `scripts/` contains repo utilities; `openspec/` hosts specs and change docs.

## Build, Test, and Development Commands
Use `pnpm` (Node.js >= 20). From repo root:
- `pnpm dev` starts the dev server via Turbo (runs `apps/web`).
- `pnpm build` builds for production; `pnpm start` runs the production server.
- `pnpm lint` / `pnpm lint:fix` run Biome linting; `pnpm format` formats with Biome.
- `pnpm type-check` runs TypeScript checks.
- `pnpm e2e` / `pnpm e2e:ci` run Playwright end-to-end tests.
- `pnpm db:generate`, `pnpm db:push`, `pnpm db:migrate`, `pnpm db:studio` manage Prisma workflows.

## Coding Style & Naming Conventions
- Indentation: tabs, size 4, LF line endings (see `.editorconfig`).
- TypeScript strict mode; prefer `interface` over `type`; avoid `enum` (use const objects).
- Naming: `camelCase` for variables/functions, `PascalCase` for components/types, `UPPER_SNAKE_CASE` for constants, `kebab-case` filenames.
- Tailwind-first styling; keep class order layout -> spacing -> color -> border -> effects.
- Import order: React/Next, third-party, internal aliases (`@/`, `@community/*`), then relative.

## Testing Guidelines
- Unit tests live under `**/__tests__/` and use `*.test.ts(x)` naming.
- Strategy: Jest + Testing Library for unit tests and Playwright for E2E; unit coverage target is 80%+ (see `DEVELOPMENT.md`).
- Run E2E with `pnpm e2e`. For new unit tests, follow patterns in existing `__tests__` folders.

## Commit & Pull Request Guidelines
- Prefer Conventional Commits: `type(scope): description` (e.g., `feat(auth): add WeChat login`).
- Branch naming: `feature/...` or `fix/...`, branched from `develop`.
- PRs target `develop` (or `main` for hotfixes) and should include a clear summary, test checklist, linked issues, and UI screenshots when relevant.

## Configuration & Secrets
- Copy `apps/web/.env.example` to `apps/web/.env.local` and update values.
- Prisma schema: `packages/lib-server/src/database/prisma/schema.prisma`.

## UI
- **Design authority (adopted 2026-11-16, revision `huahuo-2026-11-16-r1`): the huahuo visual language governs all new UI.** Read `docs/huahuo/design-language.md` (indexed guideline) and `.agents/skills/community-design-system/SKILL.md` (machine contract, hash-bound to `docs/huahuo/`) before adding components or UI.
- Core tokens — colors: brand orange `#D97757` (single accent; CTA/active/progress), `#B95E40` on-orange text, `#FBEFE9` soft tint, ink `#141413`, paper `#F0EEE6`, bg `#FAFAF8`, surface `#FFFFFF`, fill `#F4F3EF`, muted `#71706B`, hairline `rgba(20,20,19,.08)`; no red/green/blue semantic colors (errors reuse orange). Fonts: Manrope (latin/numbers, weight 800 for headings) + PingFang SC; body 15px/1.6; headings 800 weight with slight negative tracking. Radius ladder: 999px pills/buttons · 24px cards · 20px work cards · 16px inputs/posters · 14px fields · 12px icon boxes. Motion: `cubic-bezier(.2,.8,.2,1)`, hover lift `translateY(-2~3px)` + shadow-lg, pressed `scale(.97)`. Selected pill/segment state = ink bg + white text (not orange); vote active = orange. Shadow tokens: `--shadow` (hairline micro), `--shadow-lg` (float), primary button colored shadow `0 6px 16px rgba(217,119,87,.28)`.
- Implementation stays Tailwind-first; map prototype's 900px breakpoint to Tailwind `lg` (1024px). Full component contracts (21) live in `.agents/skills/community-design-system/references/design-system.json`.
- Legacy `STYLE_GUIDE.md` (High-Density Neo-Swiss) and `apps/web/public/ui-design/` are historical evidence only — they no longer govern new UI. Migrate existing pages to the huahuo language incrementally when touched (see `docs/huahuo/ADOPTION-DECISION.md`, decisions D-001/D-002/D-006).
- The project uses a single codebase for both desktop and mobile (responsive design via Tailwind breakpoints, no separate mobile app). Use `lg:hidden` for mobile-only components and `hidden lg:block` for desktop-only. Key mobile components: `TabBar` (bottom nav) and `MobileCategoryNav` (top category scroll nav).
- Mobile navigation rule: `MobileCategoryNav` (global categories like 活动/作品/组织/任务/动态) should appear on list pages (e.g. `/events`, `/projects`, `/orgs`, `/tasks`, `/posts`) and also on organization detail pages (`/orgs/[slug]`) in mobile.
- Organization detail uses its own top tabs (`overview/events/members`, query param `?tab=`) and can coexist with global mobile top category nav when required by product behavior.
- `MobileCategoryNav` "组织" tab behavior: if the user has joined organizations, navigate to their preferred/last visited organization page (`/orgs/{preferredSlug}`); otherwise navigate to `/orgs` discovery.
- On `/orgs/[slug]`, keep an explicit way to return to discovery (`/orgs`) and support organization switching for users who belong to multiple organizations.

## Agent-Specific Instructions
- If using AI assistance, read `CLAUDE.md`. For proposals/spec changes, start with `openspec/AGENTS.md`.
