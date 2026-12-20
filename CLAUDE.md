# Quarkino Panel

The admin panel for **Quarkino Core**, a white-label, feature-toggled CMS and commerce
platform. The backend lives at https://github.com/quarkinocom/quarkino-core and its OpenAPI
contract (v1.0.0) is the source of truth for every endpoint this panel calls.

The panel is built in two layers: a **generic panel layer** (primitives, panel patterns,
adapters, tokens, gates) and the **Quarkino screens** on top of it. Read
`.claude/skills/panel-foundation/SKILL.md` first; it holds the rule that keeps the layers
apart.

## Running it

```bash
./scripts/dev.sh          # dev server on :4210
npm run build             # production build
npm run lint              # eslint + the scanners
npm run typecheck         # tsc --noEmit, app and tests
npm run test:unit         # pure logic, no DOM
npm run test:dom          # components and hooks, in jsdom
npm run e2e               # Playwright against fixtures
npm run e2e:a11y          # axe over the catalogue and routes
npm run e2e:visual        # visual baselines (disabled in CI until re-recorded)
npm run e2e:engines       # Firefox, WebKit and a touch phone
npm run verify            # format, lint, typecheck and test
npm run api:types         # regenerate types from the vendored OpenAPI spec
```

**Node ≥ 24 is required** (`.nvmrc`). Go through `scripts/dev.sh` or `scripts/with-node.sh`:
Turbopack spawns a separate `node` off `PATH` for the PostCSS transform, and under an older
one it fails with a misleading Turbopack error and a 500 on every route.

**Run tests narrowly while working.** Run the test files that cover what you changed, e.g.
`./scripts/with-node.sh node --import tsx --test tests/lib/format.test.ts` (add
`--import ./tests/support/dom.ts` for `.test.tsx`). The full gate and the browser lanes run
in CI; run them locally only when asked.

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript strict · Tailwind v4 (CSS-first
`@theme`, no `tailwind.config`) · TanStack Query · Radix · Tiptap · ApexCharts ·
**motion** (only through `@/lib/motion`) · **lucide-react**. Unit and DOM tests use
`node --test`; browser tests use Playwright.

## Layout

```
src/app/            routes; (admin), (catalog) and (full-width-pages) groups; proxy.ts guards routes
src/catalog/        the component catalogue: data, renderers, fixtures (served at /catalog and over MCP)
src/components/ui/  primitives: flat, importing only ui/, lib/, hooks/ and packages
src/components/     composed from them, still product-agnostic
src/config/         brand, backend, navigation: the product's edit surface
src/lib/            formatters, calendar, branding, permissions, navigation, views
src/lib/api/        the data layer: vendored spec, generated types, adapter, session, fixtures
messages/           every user-facing string, en and fa
```

## The data layer, in one paragraph

The browser never holds a backend token. Sign-in goes through `src/app/api/auth/[action]`;
the panel's server keeps Quarkino's `access_token` / `refresh_token` in its own HttpOnly
cookies and forwards every data call from `/api/backend/…` with them attached
(`src/lib/api/session/`). One refresh serves every request that got a 401. Responses are
normalised by the adapter into `ListQuery` / `ListResult` and one `AppError`. Types are
generated from `src/lib/api/specs/quarkino.openapi.json` by `npm run api:types`.
`API_FIXTURES=1` runs the panel with no backend.

## The skills

`.claude/skills/` holds 30 skills<!--#skills-->. They are the standards, not suggestions:
load the ones a task touches before starting it. `panel-foundation` comes first.

## Non-negotiables

1. **No product vocabulary in the generic layer.** `src/components`, `src/lib` (outside the
   adapter) and `src/catalog` take props and definitions, not *orders* or *coupons*.
   Quarkino's concepts belong in screens and in a domain skill.
2. **No literals in components.** No hex, no arbitrary Tailwind value: tokens only. No
   English either: every word a person reads comes from `messages/*.json`. Navigation
   carries keys, never labels.
3. **Nothing talks to the backend directly.** Everything goes through the adapter and the
   session proxy.
4. **Types are generated from the OpenAPI spec**, never hand-written. A breaking backend
   change must fail typecheck, not surface in front of an operator.
5. **All the states, always:** loading, empty, error, success, partial, forbidden.
6. **Logical properties only.** Persian (RTL) and English (LTR) are both first-class.
7. **Client RBAC is UX, server RBAC is security.** Do both; never confuse them.
8. **Open the page and read the console.** A green build is not a working page.

## Attribution

Nothing in this repository names the assistant: no `Co-Authored-By` trailer, no
"Generated with" line, no tool name in a commit message, pull request, issue, code comment
or file.

## Working on GitHub

Issues and pull requests live on https://github.com/quarkinocom/quarkino-panel; use `gh`.
Branch from `main` and open a pull request; `main` takes changes only through the
merge queue. CI (`.github/workflows/ci.yml`) runs `checks` (lint, typecheck, unit and DOM
tests) on every pull request and the full `gate` (build, coverage, browser lanes) in the
queue, on GitHub's runners, so the suites never need to run on your machine. Backend questions go to quarkinocom/quarkino-core as issues.

## Licence

Apache-2.0 (`LICENSE`, `NOTICE`). Third-party notices are in `THIRD_PARTY_NOTICES.md`;
keep them when moving or rewriting the code they cover.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
