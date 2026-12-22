---
name: panel-foundation
description: What this repo is — the Quarkino admin panel, built as a generic panel layer plus Quarkino-specific screens — and the one rule that keeps the layers separate. Read this before adding anything; every other skill assumes it.
---

# Panel Foundation

This repo is the admin panel for **Quarkino Core** — a white-label, feature-toggled CMS +
commerce platform. Content types, taxonomy, specs, media, cart/checkout/orders, shipping,
coupons, cases (پرونده), UGC, roles, organizations. 898 operations.

It is built in two layers on purpose: a **generic panel layer** (primitives, panel patterns,
adapters, tokens, gates) and the **Quarkino screens** on top of it. The generic layer is the
part that is expensive to get wrong twice, and keeping it free of Quarkino vocabulary is what
makes a component reusable across every screen and keeps the catalogue honest.

## The one rule

> **The panel layer knows about panels. It does not know about products.**

The moment a generic file under `src/components/`, `src/lib/` or `src/catalog/` contains the
word *order*, *coupon*, *taxonomy* or *case*, the layer has stopped being generic. There is
no second warning mechanism — no lint rule catches this. It is a review responsibility.

**The rule scopes to code, not to documentation.** These skills name Quarkino's concepts
constantly, and should: a standard that says "normalise the error envelope" is unusable
without the envelope it is normalising. `definition-of-done` requires claims to be checked
against the source, which means citing it. Evidence in a skill is not leakage; a product
concept in a component is.

Concretely:

- A `StatusChip` takes `{ label, tone }`. It does not take `orderStatus`.
- A `DataTable` takes a column definition. It does not know that column 3 is a SKU.
- `src/config/brand.ts` holds *a* product name. It does not hold the product name as a
  constant anyone imports for meaning.
- Domain knowledge is written down in a domain skill (`quarkino-domain`), not in components.

## What belongs in the base

| Layer | Belongs in the generic layer | Example |
|---|---|---|
| Primitives | Yes | Button, Dialog, Combobox |
| Panel patterns | Yes | DataTable, SchemaForm, DetailShell, SavedViews |
| Adapters | Yes — the *shape*, not the endpoints | list-query normaliser, error normaliser |
| Screens | No — Quarkino code | `/orders`, `/products` |
| Fixtures with real domain data | No | a seeded order |
| Endpoint paths | No | `/admin/orders` |

The test: **could this file be dropped into a different screen, or a different backend,
unchanged?** If not, it is product code that has leaked into the generic layer.

## What the generic layer is allowed to assume

Because the backend is an OpenAPI 3.0.3 service, the generic layer may assume:

- A capability/RBAC model exists and gates navigation and actions.
- List endpoints are paginated, sortable and filterable — but **not** with which parameter
  names (see `data-layer`).
- Failures return a machine-readable code, a human message, and optional field-level detail
  — but **not** in which envelope (see `data-layer`).
- Branding may arrive at runtime from the backend (see `design-system`).

Everything past that belongs to the screens.

## How this panel was derived

This panel is a **standalone fork** of a private base: it has no upstream, and nothing arrives
from the base after the fork point. It owns every layer outright, including `src/components/`,
`src/lib/` and `src/catalog/`. The separation above is still worth keeping, because panel code
that stays panel code is what keeps a component reusable across screens. `docs/FORK.md` is the
short note.

### What the panel owns from day one

| | |
|---|---|
| `src/config/brand.ts` | name, tagline, logo, colours — the static fallback under runtime branding |
| `src/config/navigation.tsx` | the nav tree, carrying **keys** and never labels |
| `src/config/demo-user.ts` | replace when real session data exists |
| `src/app/(admin)/page.tsx` | the dashboard |
| `.claude/skills/` | the standards, plus the domain skill |
| its screens | everything Quarkino actually does |

### What the panel wires, so a screen does not have to

A first real screen should be assembly, not rediscovery. The wiring already exists:

| a screen would otherwise | now |
|---|---|
| write an `ApiProvider` and work out where it goes | `AppApiProvider`, mounted in the admin shell |
| name an adapter somewhere the api-boundary gate forbids | `src/config/backend.ts`, the one file the gate allows |
| wrap the fixture transport to add its own paths | `extendFixtures` in that same file |
| call `registerBasicFields()` and its two siblings for a hand-built `SchemaForm` | `registerPageFields()` registers all of them; `PageForm` calls it, and the shell does not, so the controls stay out of routes with no form |
| mount `WindowProvider` or crash on `useWindowManager()` | mounted in the shell |
| write `formatBytes` | `src/lib/format.ts` |
| hand-write `{ page: 1, pageSize: 10 }` for a nested list | `emptyListQuery()` |
| import `useApi` from `ApiProvider` | re-exported from the hooks module |

**A clean checkout's first `npm run lint` is green and its first `npm run build` works.**
That is the property to protect.

### What breaks a consumer

The panel is versioned from **1.0.0**. *Breaking* is wider than an API change, and each of
these goes in `CHANGELOG.md` with its migration:

| | why it is breaking |
|---|---|
| a token removed from `@theme`, or its meaning changed | a retired utility emits *nothing*, so a missed call site goes visibly wrong rather than failing loudly |
| a component's prop removed, renamed, or given a different default | call sites elsewhere in the tree are not visible from the component |
| a component moved between `src/components/ui/` and anywhere else | the import path is the contract |
| an interface a screen implements | `SavedViewStore` is the example: the screen writes the server half |
| **a scanner made stricter** | the one people forget. Existing code fails a rule it never wrote, on the merge commit, in files the change never touched |
| a message key removed or renamed | `check-messages.mjs` fails the build on a key nothing reads |

And what is **not** breaking, so the list stays usable: a new component, a new token, a new
scanner that passes on the current tree, and anything in `.claude/skills/` that records
rather than requires.

### Rules that stay on

- **The gates stay on.** The temptation is to switch off `e2e:visual` because the baselines
  are large and every edit moves them. Re-record deliberately, and treat that as the baseline.
  A gate that gets switched off is the failure mode this repository has documented more than
  any other.
- **When it is genuinely ambiguous, the test is the same one as always**: could this file drop
  into another screen unchanged? If yes, it belongs in the generic layer. If no, it belongs
  with the screen.

## Related

- Where the layer boundary is enforced in code: `component-standards`, `data-layer`.
- What "done" means for anything added here: `definition-of-done`.
