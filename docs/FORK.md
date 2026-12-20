# How this panel was derived

This repository is the admin panel for Quarkino. It started as a **standalone fork of a
private base** — a generic admin-panel template — and it has **no upstream**: nothing is
merged from the base after the fork point. The panel owns
every layer outright, including `src/components/`, `src/lib/` and `src/catalog/`.

Nothing arrives from the base any more, so there is nothing to track and nothing to rebase
onto.

## What the panel owns

| | |
|---|---|
| `src/config/brand.ts` | name, tagline, logo, colours — the static fallback under runtime branding |
| `src/config/navigation.tsx` | the nav tree, carrying **keys** and never labels |
| `src/config/backend.ts` | the backend adapter and the fixture extensions — the one file the api-boundary gate allows to name them |
| `src/config/auth.ts`, `src/config/security.ts`, `src/config/error-reporting.ts` | sign-in options, the content-security-policy lists and the error-reporting seam |
| `src/app/(admin)/` | the screens and the dashboard |
| `.claude/skills/` | the standards, plus domain knowledge |

## What stays true

The one rule from `.claude/skills/panel-foundation/SKILL.md` still holds: the generic panel
layer knows about panels, not about Quarkino's products. Keeping that separation is what
makes a component reusable across screens, and it is what the scanners in `scripts/` are
built to protect. The gates stay on; read `CLAUDE.md` before overturning one.

The catalogue MCP server (`scripts/catalog-mcp.mjs`) serves this file as `panel_guide`.
