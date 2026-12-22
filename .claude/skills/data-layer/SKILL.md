---
name: data-layer
description: The adapter boundary between the panel and the backend — normalised list queries, one error type, the generated typed client, and the fixture layer. Use when touching anything that talks to a server.
---

# Data Layer

The backend is not finished, and its contract will move. **Nothing above the adapter is
allowed to know the wire format.**

## Why there is an adapter at all

Measured from the OpenAPI spec, not assumed:

**Pagination.** Quarkino Core uses `page` (79 endpoints), `pageSize` (79), `sort` (64) and
`createdFrom` / `createdTo` (56). It is internally consistent today, but the panel should not
be reshaped by what this month's backend supports — the adapter is where that lives.

**Errors.** One envelope, with a stable machine code, a human message and field-level detail:

```
Quarkino  { error: { code, message, details: { fields } } }        1457 responses
```

## The two normalised types

Everything above the adapter speaks these, and only these:

```ts
type ListQuery = {
  page: number;
  pageSize: number;
  sort?: { field: string; dir: "asc" | "desc" }[];
  filters?: Record<string, unknown>;
  range?: { from?: string; to?: string };
};

type AppError = {
  code: string;            // branch on this, never on message
  message: string;         // show this
  fields?: Record<string, string>;   // maps onto form inputs
  requestId?: string;      // show when present
  status: number;
  retryAfterSeconds?: number;  // a 429/503's wait, parsed from the header
};
```

The backend gets one adapter module that translates in both directions. Pointing the panel at
another backend is one new adapter, not a rewrite of every list screen.

**Never branch on `message`.** It is human text, and Quarkino localises it per request.

### The delivered list adapter

`src/lib/api/` — `list-query.ts` holds the types, `adapter.ts` the shared translation, and one
implementation per backend. An adapter is parameterised by a small **per-endpoint descriptor**
rather than by the backend alone, because a backend is rarely uniform enough to describe once:

```ts
{ pagination: "page-limit" | "page-per-page" | "page-size" | "limit-offset" | "cursor" | "capped",
  itemsKey?: string,           // where the records are in the body
  sortable?: readonly string[],   // a closed list; absent means no sorting
  searchable?: boolean,
  range?: { from, to },        // what it calls the ends of its date range
  maxPageSize?: number }
```

**Do not write one by hand.** Every operation is in
`src/lib/api/generated/quarkino-operations.ts`, one export per `operationId`, with its
descriptor under `.list`: `useList("orders", listOrders.path, listOrders.list, query)`. It also
carries who may call it and whether its shape is promised, which `useSession().offers(operation)`
turns into *draw it*, *do not*, or *ask the record*. An experimental operation is not offered
until its id is in `experimentalOperations` in `src/config/backend.ts`. Only files under
`src/app/` and `src/screens/` may import the table, and `@/lib/api/shapes` beside it
(`Answer<"getCurrency">`, `Body<…>`, `Row<…>`); a component takes what it needs as props. It names
them from `generated/operations/`, a file for each area of the API, because a bundler ships a
module whole to every route that shares it: a screen carries the areas it asks and no others.
The three operations the shell asks on every page are in `quarkino-shell-operations.ts`.

Two measurements forced that shape.

**Quarkino's response side has 90 shapes.** Page info sits in the same three keys (`total`,
`page`, `pageSize`) on its 131 paged lists, and six more go by `nextCursor`, but the array of records is named per endpoint —
`entries`, `items`, `products`, `rates`, `addresses`, `orders`, `wallets`… No adapter can find
the records without being told, which is what `itemsKey` is for.

**Sorting is a single column.** Quarkino's `sort` is a single string with a `-` prefix for
descending, drawn from a **closed enum that differs per endpoint** — the spec says anything
else is a 400. `ListQuery.sort` stays an array anyway, because the panel should not be
reshaped by what this month's backend supports; the adapter is where the ceiling lives.

### The delivered error normaliser

`app-error.ts` holds the type and the transport failures; each adapter's `toAppError` reads its
own envelope. Quarkino's message is *"localized per request"* — so matching on message text
breaks the moment an operator switches language; branch on `code`.

**The error is built from an allowlist, never spread.** A backend envelope may carry a `debug`
stack trace outside production, and `security-review` requires it stripped at the adapter. A
`delete` would do that until somebody adds a field; constructing only `code`, `message`,
`fields`, `requestId` and `status` does it by construction — the same posture
`src/lib/branding/validate.ts` takes toward a config payload. A test asserts not just that
`debug` is gone but that no internal host, query or trace survives anywhere in the object.

**There is always a code to branch on.** `NETWORK_ERROR`, `TIMEOUT`, `MALFORMED_RESPONSE` and
`UNKNOWN_ERROR` cover everything that never reached a backend, so a caller never has to check
whether a code exists before switching on it. A thrown value's own text is never used as the
message: it is not localised, and on some runtimes it carries the URL — which is how a token
in a query string reaches a screenshot.

**Field errors flatten to dotted paths** — `address.city`, `items.0.sku` — because
`schema-forms` recurses into `GROUP` and a nested error has to find its input. Quarkino
documents exactly one shape (`details.fields` as `{ field: message }`); the normaliser also
reads the handful of other shapes a server plausibly sends and rebuilds every value as a
string.

Status codes worth knowing, measured: Quarkino declares 400 · 401 · 403 · 404 · 409 · **410** ·
413 · 415 · 422 · **428** · 429 · 503 — and **no 500 anywhere**. The status is taken from the
transport rather than the body, because Quarkino omits it from the body and HTTP is the one
thing every backend agrees on.

### How long to wait

`retryAfterSeconds` is the one field that comes from a **header** rather than the envelope, so
an adapter never builds it: `withRetryAfter` attaches it where a response's headers are still
in hand — `ApiClient.unwrap` and the sign-in route's `failure()`. It is parsed, never passed
through: seconds or an HTTP-date, rounded **up**, capped at an hour, and absent when the
header is missing or is neither form. Absent is not zero — it means the server did not say.

Measured: Quarkino declares 429 on fourteen operations and the `Retry-After` header on none.
So the panel has to be right both ways — with the header and without — and the fixture backend
serves both (`FIXTURE_THROTTLED`).

**A 429 is not a failed credential.** The refresh route no longer clears the session on one,
and `RefreshCoordinator` holds for the stated wait rather than ending the session — every
401 inside it answers with the wait, and no refresh goes out until it is over.

### What happens when a query asks for something impossible

**Thrown in development, warned and dropped in production.** A developer wiring a table to the
wrong endpoint should find out immediately; an operator mid-task should get their records
rather than a blank screen because a sort column was not allowed.

The option that is never acceptable is the third one — dropping it silently in both. A sort
that quietly does nothing looks exactly like a sort that does not work, and the bug survives
for months because nobody can tell the difference.

`hasMore` is **derived** from total, page and size rather than read from the body, even if
a backend sends it: one derivation is easier to trust than two sources that can disagree. So is
the page size — a server that caps at 100 when asked for 500 says so in its response, and a
table that keeps believing its own request paginates against a page size that does not exist.

## The typed client

Types are **generated** from the OpenAPI spec. Hand-writing a response shape is forbidden.

The reason is specific to our situation: the backend is alpha and its endpoints will
move. With generated types, a breaking backend change **fails typecheck in CI** — it does not
wait to surface as a runtime bug in front of an operator. That is the whole defence.

Regenerate on every spec update; the diff in the generated file *is* the changelog.

### The delivered mechanism

`openapi-typescript`, **types only** — no hooks, no runtime. Two reasons beyond taste: a
generator that emits hooks emits *runtime per operation*, and ~1,000 operations of that is a
lot to carry in a panel whose own rule is that nothing above the adapter knows the wire
format; and the boundary below is far easier to hold when the artefact physically
cannot be imported into a component. Adding `orval`/`kubb` on top for hooks would be a
deliberate decision.

The spec is **vendored** at `src/lib/api/specs/`, with their capture date in the README
beside them, so generation is reproducible on a clean checkout with no network and no access
to the backend. `npm run api:types` regenerates; `npm run lint` runs the same thing in
`--check` mode, so a spec committed without its output fails the build.

The types never reach the bundle: the barrel is `export type *`, so a value import cannot
creep in without the statement itself changing. The operations table is values, one export
each, so a screen carries only the ones it names.

### How much is actually typed

Generation prints this every run, and the number matters more than it looks:

| | operations | typed 2xx | typed request body |
|---|---|---|---|
| Quarkino Core | 933 | **840 (90%)** | 349 (81%) |

"A breaking change fails typecheck" holds **only for the operations whose responses carry a
shape.** The rest declare a 2xx with no schema at all, so those stay `unknown`
whatever the tooling. That is a fact about the spec, not the generator, and it is printed
rather than buried so nobody reads "typed client" as "typed everywhere". A *fall* in the
number means an endpoint lost its schema — worth asking about before it becomes a runtime
surprise.

## The boundary between components and the wire format

**Only files under `src/lib/api/` may name the backend's generated shapes.** Everything above
the adapter speaks `ListQuery` and `AppError` and does not know what the wire looks like.

That is what keeps a screen portable across backend changes. Break it and the failure is
silent: a component that imports `Quarkino.paths[…]` because the shape was convenient
typechecks and renders, and only fails when the backend moves — by which time it is a rewrite
rather than an import.

`scripts/check-api-boundary.mjs` enforces it and is proved in both directions against
`tests/fixtures/gates/`. The generated file exports `paths`, which is re-exported as
`Quarkino`, so a generated shape is always named for the backend it came from.

## Server state

- GET data lives in a server-state cache (TanStack Query). It does **not** live in ad-hoc
  `useState`.
- Mutations invalidate precisely; optimistic updates always reconcile against the server
  response.
- On `401`, run the refresh flow once; on a second `401`, route to login. `ApiClient` does this
  through the `RefreshCoordinator` that `AppApiProvider` builds (`react/session-refresh.ts`).
  A page holding unsaved input (`useUnsavedWork`) is kept rather than reloaded — see
  `security-review`. A hand-assembled form calls `useUnsavedWork(dirty)` itself; `SchemaForm`
  already does.
- **The browser never calls the backend.** Every request goes to `DATA_ROUTE`
  (`/api/backend/…`) on the panel's own origin, and the panel's server attaches the credential
  (`session/forward.ts`). There is no setting that points the browser at the backend
  directly; `API_BASE_URL` is read on the server only. Under `API_FIXTURES=1` the fixture
  transport answers in the browser and the route is not involved.

### The delivered pipeline

**+7.8 KB gzipped**, measured before and after wiring the provider (729,606 → 737,621 bytes of
client JS). Well inside `performance-budget`'s +20 KB, and a third of the library's raw size
because nothing unused is imported.

Every request goes through `ApiClient`, which is the only place that builds a URL. `transport`
is a seam rather than a hard-wired `fetch`: the panel has to be demoable against a backend
that is alpha and often not running, and the fixture layer fills that seam with fixtures without the
pipeline knowing.

**Cache defaults, each one a decision rather than a library default:**

| | | why |
|---|---|---|
| `staleTime` | 60s | The default is 0 — a request per navigation, for a panel that mounts the same list on every click |
| `gcTime` | 5 min | Longer than stale on purpose: going *back* shows the old page instantly while the new one loads |
| `refetchOnWindowFocus` | **on** | A console on a second monitor is the normal case, and acting on an hour-old number is worse than a request |
| `refetchOnReconnect` | **off** | Fires on every wifi blip; a dozen live queries then send a dozen requests at the worst moment |
| mutation `retry` | none | A mutation is a thing a person did; repeating it automatically can repeat *it* |

**Retries stop at anything the server refused on its merits.** A 401 is not transient —
retrying it three times turns one expired session into three failed requests and delays the
refresh that would have fixed it. A retried 409 can duplicate work someone already did. Only
network failures, timeouts and 5xx are retried, twice at most.

### Query keys

```
[backend, resource]                    everything for that resource
[backend, resource, "list", query]     one page, with its query
[backend, resource, "detail", id]      one record
```

TanStack matches key prefixes, so `[backend, resource]` clears lists *and* open detail views
while `[backend, resource, "list"]` leaves the details alone. Both are one call; which one is
a decision, and `MutationScope.invalidate` makes it an explicit one. The blunt alternative —
`invalidateQueries()` with no key — refetches every query on the screen: the panel stays
correct and feels broken, which is the worst combination to debug because nothing is wrong.

The backend is in the key because two records with the same id from different backends are
not the same record.

Keys are built by `queryKeys.*`, never written at a call site: the key builder decides **what
is part of cache identity**, so a caller carrying an extra property — a scroll position, a
request id — cannot split one cache entry into two and turn a cache hit into a request.

*Not* for sorting object keys: TanStack's `hashKey` already does that, and the first version of
this module claimed otherwise. The claim survived its own test because `assert.deepEqual`
ignores key order too.

### Optimistic updates

Five steps, and the first is the one that gets missed:

1. **Cancel** in-flight queries for the key, or one lands after the optimistic write and
   overwrites it with the value from before.
2. **Snapshot** what is there.
3. **Apply** what the operator expects.
4. On error, **roll back** to the snapshot.
5. On settle, **invalidate** — what the operator expected and what the server did are not
   always the same, and the server is the authority.

Skipping step 1 gives the worst symptom available: the change appears, then silently reverts a
moment later, and only on a slow connection.

### An action that needs a fresh factor

Nothing is declared: any write may be asked for one, by a policy that changes with a setting, and
a decision a screen has to remember is a decision a screen forgets. Every mutation function is
wrapped in `runWithStepUp`, so the retry after a grant is **the same `mutationFn` with the same
variables** — nothing is rebuilt from the form, and `onSettled` invalidates once, for the run
that counted. Where no `StepUpProvider` has an adapter it is a no-op. The rest is in
`security-review`.

### Work that finishes later

`usePoll(resource, path, id, { settled })` asks a status endpoint until the work behind
it has finished. **It takes a predicate, not a field name, because a spec has no shared status
shape.** Measured on 2026-09-27:

- Quarkino has one, `GET /me/data-export`, which says `request.status` in
  `PENDING | READY | FAILED | EXPIRED`.

- **It is not a second cache.** Each ask is the TanStack query's own `refetch`, under
  `queryKeys.status`, so the answer is cached like any other. The query never fetches or
  retries on its own. The poll is the retry, on its own backoff.
- **The policy is `DEFAULT_POLL_POLICY`**: 2 s, times 1.5 per ask, capped at 30 s, and it
  gives up after an hour. A 4xx stops the poll (`failed`), because asking again cannot
  change it. Anything else is transient, and the next ask is the retry. *Settled* includes
  finishing badly: a FAILED export is as final as a READY one.
- **A hidden page is not asked for.** Showing it asks at once, rather than waiting out the
  rest of a thirty-second backoff.
- **`Poller` in `src/lib/api/polling.ts` is the part a test drives.** Its clock, timer and
  visibility are injected on `RealtimeConnection`'s terms, so an hour of backoff is a loop
  and twenty start/stop cycles are a test.

**What it does not do is tell anybody who has left.** A toast does not survive a navigation. What the operator does get is that
the work's state lives on the server, so coming back to the screen asks at once and shows
where the work got to. That was decided as *not yet*. A persistent strip in the
chrome is the answer if one becomes necessary, and it would be built on `Poller`.

## Fixtures

Generated types describe the *shape*; fixtures supply the *values*.

Fixtures must simulate reality, not a happy path: latency, an error response, an empty list,
a page-2, and a partial-success bulk result. A screen that has only ever seen the happy
fixture has not been built.

**Fixtures carry no product vocabulary** — see `panel-foundation`. Seed a list of generic
records, not a list of orders.

### The delivered layer, and the line it had to draw

The issue asked for fixtures typed against the generated client *and* free of product
vocabulary. `panel-foundation` says those are not both possible in the shared machinery — it
lists "fixtures with real domain data" and "endpoint paths" as things that do not belong
there, and a fixture typed against `Quarkino.paths["/…"]` is both.

So the split follows the one already drawn for adapters — *the shape, not the endpoints*:

- **The machinery** is typed against the normalised contract. Generic records: id, name,
  status, two dates, an amount.
- **`fixtures/screen-<name>.ts`** is one screen's own data, typed by `shapes.ts` and held
  against the contract by `tests/contract/screen-fixtures.test.ts`. That is where a spec change
  should break a build. `records.ts` answers every path no screen has taken.

Worth knowing how much that guarantee is worth even there: 19% of Quarkino's operations
declare a 2xx with no schema, and a fixture typed against `unknown` cannot fail.

### It is a `Transport`, not a special case

`fixtureTransport` plugs into the seam the request pipeline already had. Nothing else knows
which transport it has — not the adapters, not the refresh coordinator, not the cache — so
local development, unit tests and the E2E suite drive the same fixtures because there is only one
thing to drive.

**It answers in the backend's dialect, not the normalised one.** A fixture that answered
normalised would skip the adapter — the thing under development — and let a mapping bug
through every test. Proved by making it answer normalised: seven tests fail.

### Two defaults that are decisions

**Latency is 300 ms, never zero.** An instant fixture means every loading state is skipped in
development and first appears in front of an operator on a real connection.
`loading-and-feedback`'s thresholds only mean something if something crosses them.

**Unset serves the real backend**, not fixtures. A panel that silently serves fixtures because
a variable was missing is a panel that demos perfectly and ships broken.

```bash
API_FIXTURES=1 ./scripts/dev.sh                          # fixtures
NEXT_PUBLIC_API_SCENARIO=empty API_FIXTURES=1 …          # look at a state without editing code
```

## Related

- Rendering the error: `component-standards` (the states contract).
- Mapping `fields` onto inputs: `schema-forms`.
