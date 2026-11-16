---
name: community-design-system
description: Apply the community repository design system within its declared platform, module, and path scope. Use only after verifying the bound sources remain current.
---

# community Design System

Adoption revision: `huahuo-2026-11-16-r1`. Mode: `extracted`.

## Applicability

- Repository: `community`
- Paths: `apps/web`
- Platforms: web-desktop, web-mobile
- Modules: apps/web (Next.js App Router + Tailwind), packages/ui (shared components)

If repository identity or path scope does not match, do not apply this Skill. Read [the bound design model](references/design-system.json) and verify its sources before high-fidelity work.

## Sources

- `docs/huahuo/style.css` — authority; design tokens (:root), typography scale, radius/shadow/motion system, all component patterns; SHA-256 `6209a4224c4032e7ce75acc6db978673b348713939afb24adabb304cafe1837a`
- `docs/huahuo/index.html` — implementation; homepage: hero carousel, stats band, work wall, join steps, FAQ; SHA-256 `856761313fd6ea6263ccc2a2231841926707a20553d21594f431c6c266952518`
- `docs/huahuo/events.html` — implementation; event list: featured poster carousel, toolbar (search/pills/segmented/select), vertical timeline, grid cards; SHA-256 `d5a04de1702b2c3d4de6cf591c76f2206b42b4bf680a67ee5fee1323fdef1756`
- `docs/huahuo/me.html` — implementation; profile: header with spark watermark, stats, badges, avatar stack; SHA-256 `335b154e2db358175effe22a104379939361136d6e166ddfb022c10620d01938`
- `docs/huahuo/admin.html` — implementation; admin: list rows with hairline dividers, status button groups; SHA-256 `8440415995c5f867e70f96a1f0f255821aae3079b3be7d4d9a53ffb746778ad3`
- `docs/huahuo/screen.html` — implementation; venue big screen: viewport (vh/vw) scaled typography, paper background, white panels; SHA-256 `546d2efedbf995718ceeb2098b78d079eb4e382da4a5a87699334554169f9265`
- `docs/huahuo/ADOPTION-DECISION.md` — authority; adoption verdicts D-001..D-009 recorded by repository owner on 2026-11-16; SHA-256 `2bcdd0e8229baffe4fc2f5046b72cf9634f80442726a050105a0ac2ce12e33c3`

## Reuse

- Token family `color` comes from `docs/huahuo/style.css`; use its actual values rather than duplicating them here.
- Token family `typography` comes from `docs/huahuo/style.css`; use its actual values rather than duplicating them here.
- Token family `radius` comes from `docs/huahuo/style.css`; use its actual values rather than duplicating them here.
- Token family `shadow-elevation` comes from `docs/huahuo/style.css`; use its actual values rather than duplicating them here.
- Token family `motion` comes from `docs/huahuo/style.css`; use its actual values rather than duplicating them here.
- Token family `layout-grid` comes from `docs/huahuo/style.css`; use its actual values rather than duplicating them here.
- `Button (btn-primary/btn-ghost/btn-ink/btn-sm)` from `docs/huahuo/style.css`: 40px pill, primary = orange bg + colored shadow rgba(217,119,87,.28); pressed scale(.97); disabled opacity .4 without shadow
- `Pill / Segmented selector` from `docs/huahuo/style.css`: pill.on and seg button.on use INK background + white text, not orange
- `Tag (default/hot/warn/ink)` from `docs/huahuo/style.css`: 24px pill; hot = orange-soft bg + orange-d text; warn = #FFF4D6/#8A6400 (only exception hue)
- `Card (card/card.soft/card.dashed)` from `docs/huahuo/style.css`: white bg + 1px hairline --line + 24px radius; dashed variant centered for empty states
- `Auto cover (cover.auto c0-c3)` from `docs/huahuo/style.css`: poster-feel cover without images: 4-color rotation (ink/orange/paper/orange-soft) + big title + decorative circle shape that scales/rotates on hover
- `Poster (poster/poster.ph)` from `docs/huahuo/style.css`: 3/4 aspect; placeholder = orange-soft bg + translucent spark watermark + bold title
- `Input / Select / Textarea / Field` from `docs/huahuo/style.css`: 44px height, 14px radius; focus = orange border + 3px rgba(217,119,87,.15) ring + white bg; error = orange border + orange-soft bg
- `Chips (checkbox pills)` from `docs/huahuo/style.css`: checked chip = orange bg + white text
- `Search bar` from `docs/huahuo/style.css`: 44px white surface pill with shadow, muted icon + input
- `Modal (+ mobile bottom drawer)` from `docs/huahuo/style.css`: 24px radius, backdrop rgba(20,20,19,.35) + blur(4px); mobile: bottom sheet with 24px top radius
- `Toast` from `docs/huahuo/style.css`: ink bg pill, bottom center; used for login-required nudges instead of modal interruption
- `Progress / Rank bar / Stagebar` from `docs/huahuo/style.css`: 6px rounded track on fill; orange fill; top-3 rank numbers orange; stagebar 5 segments (done=ink, active=orange)
- `Vertical timeline (tl)` from `docs/huahuo/events.html`: 2px hairline spine + 12px dot nodes; live node = solid orange
- `Topbar + Mobile floating TabBar` from `docs/huahuo/style.css`: desktop: sticky top bar 68px, max-w 1120, nav right; mobile: 56px bar + bottom floating 24px-radius tab island with safe-area inset
- `Section title (sec-title + kicker)` from `docs/huahuo/style.css`: orange uppercase kicker 12px/.14em above; title row with flex hairline filler
- `Evhead dark section header` from `docs/huahuo/style.css`: ink bg, 28px radius, rotated 2deg poster with deep shadow, translucent white text
- `Sticky rail layout (cols/rail)` from `docs/huahuo/style.css`: minmax(0,1fr) + 320px sticky rail, collapse to single column on mobile
- `Avatar / Avatar stack (stack)` from `docs/huahuo/style.css`: orange default bg white text; stack overlaps -8px with 2px surface border
- `Badge card (badge/badge.lock)` from `docs/huahuo/style.css`: 18px radius row card, 40px round orange-soft icon box; locked = opacity .55 + fill icon box
- `Live banner (banner + pulse dot)` from `docs/huahuo/style.css`: orange-soft bg 20px radius, orange dot with 1.6s pulse ring animation
- `FAQ (details/summary)` from `docs/huahuo/style.css`: hairline dividers, orange +/− marker
- `Spark watermark (spark-bg)` from `docs/huahuo/style.css`: brand spark SVG placed oversized, overflowing right, low opacity, on hero/cards/dark headers/profile

## Themes and viewports

- Themes: light
- `desktop`: 1440 x 900
- `mobile`: 390 x 844

## Interaction states

- default, hover, focus, active-pressed, disabled, loading-skeleton, empty, error, selected-on

## Prototype guidance

- Implement tokens as Tailwind arbitrary values or theme extension; stay Tailwind-first per AGENTS.md; do not introduce a new UI framework.
- Breakpoint mapping: huahuo prototype's 900px breakpoint maps to Tailwind lg (1024px) in this repo; keep single-codebase responsive pattern (mobile-first classes).
- Copy spark.svg and Manrope variable font from huahuo-site into apps/web/public/fonts and apps/web/public/icons when the first migrated page needs them (assets are outside this repo).
- The vh/vw-scaled screen.html layout applies only to venue big-screen pages, not to product pages.
- Design review prototypes are task-local; do not write new prototypes into legacy apps/web/public/ui-design/.

## Checks

- `pnpm lint`
- `pnpm type-check`

## Decisions

- `D-001` confirmed: Huahuo visual language replaces High-Density Neo-Swiss as the design authority for new UI across apps/web (source `docs/huahuo/ADOPTION-DECISION.md`)
- `D-002` confirmed: Existing Neo-Swiss UI migrates incrementally: new pages follow huahuo language; legacy pages adopt it when touched; no big-bang rewrite (source `docs/huahuo/ADOPTION-DECISION.md`)
- `D-003` confirmed: Implementation stays Tailwind-first (AGENTS.md engineering constraint); huahuo visual values map to Tailwind tokens/arbitrary values (source `docs/huahuo/ADOPTION-DECISION.md`)
- `D-004` confirmed: Prototype 900px breakpoint maps to Tailwind lg(1024px); layout thresholds follow implementation breakpoints (source `docs/huahuo/ADOPTION-DECISION.md`)
- `D-005` confirmed: Single-accent system: no red/green/blue semantic colors; error states reuse orange; warn yellow #FFF4D6/#8A6400 is the only exception hue (source `docs/huahuo/style.css`)
- `D-006` confirmed: Legacy authority demoted: STYLE_GUIDE.md and apps/web/public/ui-design/ become historical evidence only, not current rules for new UI (source `docs/huahuo/ADOPTION-DECISION.md`)
- `D-007` suggested: Dark theme is undefined in the huahuo source; define before any dark-mode work (source `docs/huahuo/style.css`)
- `D-008` suggested: Deliver three native material layers (page baselines / component gallery / style preview) with the first real UI task that consumes this skill (source `docs/huahuo/ADOPTION-DECISION.md`)
- `D-009` suggested: Manrope font license note: huahuo bundles a TTF; verify redistribution terms before committing the font binary into this AGPL-3.0 repo (source `docs/huahuo/ADOPTION-DECISION.md`)

When a bound source changes, locate affected rules and pages before refreshing this Skill. Preserve confirmations whose source and scope did not change.
