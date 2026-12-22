# The generated client

Types for the backend, generated from the spec vendored beside them. Nothing here is
written by hand, and nothing here is imported from outside this directory.

## Refreshing after a spec changes

```bash
# 1. Replace the spec, keeping the file name and recording the capture date below.
cp ~/Downloads/quarkino-openapi.json src/lib/api/specs/quarkino.openapi.json

# 2. Regenerate.
npm run api:types

# 3. Read the diff. It is the changelog.
git diff src/lib/api/generated/
```

`npm run lint` runs the same generation in `--check` mode, so a spec committed without its
regenerated output fails the build rather than leaving the two to drift.

## What the vendored spec is

| | source | captured | OpenAPI | paths | operations |
|---|---|---|---|---|---|
| `specs/quarkino.openapi.json` | Quarkino Core — Backend API v1.0.0 (core `0bb37824`) | 2026-12-22 | 3.1.0 | 713 | 933 |

It is vendored rather than fetched so generation is reproducible on a clean checkout with
no network and no access to the backend.

## How much of it is actually typed

Generation prints this on every run, and the number is the point:

```
  spec        operations   typed 2xx      typed body     generated
  quarkino           933   840 (90%)      349 (81%)      97493 lines
```

`data-layer` says the generated client is the panel's defence against a moving contract: a
breaking change fails typecheck instead of surfacing in front of an operator. **That holds
only for the operations whose responses carry a shape.** An operation that declares a 200
with no schema is `unknown` no matter which generator is used — a fact about the spec, not
the tooling.

Watch the number. It should climb as the backend firms up; a fall means an endpoint lost its
schema, and that is worth asking about before it becomes a runtime surprise.

## When the diff breaks the build

A red typecheck after regenerating is the mechanism working. In order:

1. **Read the diff first.** It tells you whether a field was removed, renamed, or made
   optional — three very different conversations with the backend.
2. **Fix the adapter, not the screen.** The break should surface in `src/lib/api/`, because
   that is the only place that names a backend's shapes. If it surfaced anywhere else,
   something imported past the boundary and `scripts/check-api-boundary.mjs` should have
   caught it — that is a gate bug worth fixing too.
3. **Never widen a generated type to make it pass.** The file is regenerated; the edit
   disappears on the next run and takes the warning with it.
4. If an endpoint genuinely went away, the screen that used it needs a decision, not a cast.

## The boundary

Only files under `src/lib/api/` may import these types. Everything above the adapter speaks
`ListQuery` and `AppError` and does not know which backend answered — which is what keeps a
screen portable to a fork on another backend.

`scripts/check-api-boundary.mjs` enforces it, and is proved in both directions against
`tests/fixtures/gates/`.

## Developing without a backend

The backend is alpha and not reliably available, so the panel is built against
fixtures by default in development. **One variable switches it:**

```bash
API_FIXTURES=1 ./scripts/dev.sh     # serve everything from fixtures
./scripts/dev.sh                    # talk to API_BASE_URL
```

Unset means the real backend, not the other way round. A panel that silently serves fixtures
because a variable was missing is a panel that demos perfectly and ships broken.

### Looking at a state without editing code

```bash
NEXT_PUBLIC_API_SCENARIO=empty   API_FIXTURES=1 ./scripts/dev.sh
NEXT_PUBLIC_API_SCENARIO=error   API_FIXTURES=1 ./scripts/dev.sh
NEXT_PUBLIC_API_SCENARIO=slow    API_FIXTURES=1 ./scripts/dev.sh
```

| scenario | what it is for |
|---|---|
| `populated` | a full first page — the one everybody builds against |
| `second-page` | genuinely different rows, so a broken offset shows up |
| `empty` | no records. **Not the same as zero** — empty carries the action that would fill it |
| `slow` | 2.5s, long enough to read the skeleton and lose patience |
| `error` | any documented status; `FIXTURE_ERRORS` has all thirteen |
| `partial` | a bulk action where some rows failed, with a verdict per record |

Latency defaults to 300ms rather than zero. An instant fixture means every loading state is
skipped in development and first appears in front of an operator on a real connection.

### Why the fixture speaks the backend's dialect

`fixtureTransport` answers in Quarkino's `{ items, total, page, pageSize }` — not in the
normalised shape. A fixture that answered
normalised would skip the adapter, which is the thing under development, and let a mapping bug
through every test.

### What a fork replaces

`records.ts` holds generic records — id, name, status, two dates, an amount — because
`panel-foundation` says fixtures with real domain data do not belong in the base. A fork
replaces that one file with its own, typed against its generated client. **That is where a
spec change should break a build**, and it is the half of the acceptance criterion that survives contact with
the forkability rule.
