# Quarkino Panel

The admin panel for [Quarkino Core](https://github.com/quarkinocom/quarkino-core), a
white-label, feature-toggled CMS and commerce platform. Persian (RTL) and English (LTR) are
both first-class.

> **Status: early.** This is the panel's foundation (components, data layer, session, gates);
> the Quarkino screens are being built on top of it. The backend contract it targets is
> Quarkino Core's OpenAPI v1.0.0.

## What is in it

| | |
|---|---|
| **161 catalogued components**<!--#catalog-entries--> | 154 primitives<!--#ui-components--> in `src/components/ui/`, one file each, plus the composed and layout entries above them |
| **Five subsystems** | `DataTable` (server-driven, virtualised, preference-aware) · `SchemaForm` (21 field types from a registry) · `DetailShell` · the navigation registry · the window manager |
| **A data layer** | the vendored Quarkino OpenAPI spec, generated types, one adapter, one error type, TanStack Query, and a session that keeps no token in the browser |
| **A panel layer** | lists and saved views, dashboard widgets, charts, a command palette, notifications, an audit timeline, permissions, trees, tours and help |
| **An editor** | Tiptap 3, in either direction, in a chunk no route's initial HTML asks for |
| **i18n and RTL throughout** | two locales, logical properties only, Jalali dates by asking `Intl` rather than by carrying a table |
| **The gates** | fourteen scanners<!--#scanners--> and five browser suites, plus 30 skills<!--#skills--> that say what "right" means before anything measures it |

## Running it

```bash
npm install
./scripts/dev.sh          # dev server on :4210
```

**Node ≥ 24 is required** (`.nvmrc`). Always go through `scripts/dev.sh` or
`scripts/with-node.sh`: Turbopack spawns a separate `node` off `PATH`, and an older one fails
with a misleading error.

Without a backend, run with fixtures:

```bash
API_FIXTURES=1 ./scripts/dev.sh
```

Against a Quarkino Core instance, set `API_BACKEND=quarkino` and `API_BASE_URL` (see
`.env.example`).

To run the published image on a server, see [`deploy/dokploy`](deploy/dokploy/README.md).

| command | what it does |
|---|---|
| `npm run verify` | format, lint (eslint + the scanners), typecheck, unit and DOM tests |
| `npm run e2e` | Playwright against fixtures, en and fa |
| `npm run e2e:a11y` | axe over the catalogue and every route |
| `npm run api:types` | regenerate types from `src/lib/api/specs/quarkino.openapi.json` |

## The rules that will fail your build

Each has a skill behind it in `.claude/skills/`.

1. **No product vocabulary in the generic layer.** Components take props, not *orders*.
2. **No literals in components.** No hex, no arbitrary Tailwind value, and no English: every
   word a person reads comes from `messages/*.json`.
3. **Nothing talks to the backend directly.** Everything goes through the adapter and the
   session proxy, speaking `ListQuery` and `AppError`.
4. **Types are generated from the OpenAPI spec**, never hand-written.
5. **All the states, always:** loading, empty, error, success, partial, forbidden.
6. **Logical properties only.**
7. **Client RBAC is UX, server RBAC is security.**
8. **Open the page and read the console.**

## Layout

```
src/app/            routes; proxy.ts guards them
src/components/ui/  the primitives, one file each
src/components/     composed, still product-agnostic
src/catalog/        the component catalogue: data, renderers, fixtures
src/config/         brand, navigation, backend
src/lib/            formatters, calendar, branding, windows, navigation
src/lib/api/        the data layer: spec, generated types, adapter, cache, session, fixtures
messages/           en and fa strings
.claude/skills/     the standards
scripts/            the scanners and the bundle report
e2e/ tests/         Playwright, and `node --test`
```

## The catalogue

`/catalog` lists every entry, grouped by kind and searchable by name **or by what a component
does**. `/catalog/<Name>` renders one entry's full variant × state matrix from its
declaration, so no entry can quietly skip an axis — and four browser gates measure those
cells, which is how a declared state that cannot demonstrate itself becomes a build failure
rather than a screenshot nobody compared.

The entries declare 831 states<!--#catalog-states--> across 618 variant combinations<!--#catalog-combinations-->.

`src/components/ui/` holds the primitives and 53 modules<!--#ui-modules--> beside them.
**A `.tsx` in there owes the catalogue an entry** — `npm run lint` fails without one — and a
`.ts` beside it is the half a test can hold and owes nothing.

**It is also an MCP server.** `.mcp.json` declares `catalog`; `scripts/catalog-mcp.mjs` speaks
stdio JSON-RPC with no dependencies and nothing fetched at launch.

| tool | ask it |
|---|---|
| `catalog_search` | *does the panel already have a component for X?* — in plain words |
| `catalog_get` | one component's full contract: variants, states, props, a pasteable example |
| `catalog_list` | the whole inventory, grouped by kind |
| `catalog_status` | when the index was generated, and what on disk is missing from it |
| `panel_guide` | the guides in `docs/` |
| `panel_rules` | the rules themselves, read out of the skills by topic — rtl, numbers, tokens, radius, forms and ten more — for an agent that cannot load `.claude/skills` |
| `panel_recipe` | how a whole screen is composed here — list, detail, settings, form, queue, board, wizard, print, dashboard — naming only catalogued components |

It reads `public/catalog.json`, so **an entry in `src/catalog/meta.ts` is what being in MCP
means** — there is no second registration step.

Ask it before building anything. That is what it is for.

## Contributing

Issues and pull requests: https://github.com/quarkinocom/quarkino-panel. CI runs the full
gate on every pull request. Backend questions belong in
[quarkino-core](https://github.com/quarkinocom/quarkino-core/issues).

## Licence

[Apache-2.0](LICENSE). See [`NOTICE`](NOTICE) and
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for the third-party work this builds on.
