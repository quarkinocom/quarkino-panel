---
name: security-review
description: Front-end security for this panel — token handling, the RBAC boundary, one-shot WebSocket tokens, PII in logs and errors, and the XSS surfaces a schema-driven panel actually has. Use before shipping anything touching auth, roles, uploads or rich text.
---

# Security Review

This panel is the highest-privilege surface of the product. An operator here can refund an
order or delete a customer's content.

## The boundary that matters most

> **Client-side RBAC is UX. Server-side RBAC is security.**

Hide what a capability forbids so operators are not shown doors they cannot open — and never
treat that hiding as an access decision. The backend enforces capabilities; the panel's job
is to not *contradict* them, not to *be* them.

Corollary: never derive a permission from data the client can edit. A capability comes from
the server's own answer (`/admin/navigation/`, the session), not from a role name parsed out
of a JWT in the browser.

## Tokens and sessions

- Auth tokens live in **HttpOnly cookies**, never `localStorage` — an XSS that can read
  storage becomes a full session takeover.
- One refresh attempt per 401; a second 401 routes to login. Never loop.
- **Never put a token in a URL.** It lands in browser history, in referrers, and in server
  logs.

### What leaving takes with it

Operators share machines, and every browser store the base keeps is per browser, not per
user. So a session that ends — **by sign-out or by expiry**, and the second is the one
nobody clicks — forgets the operator: `forgetOperator()` in `src/lib/browser-storage.ts`,
called by `signOut` and `endSession` in `session-refresh.ts` and on the expiry path that
keeps a page with unsaved input.

| key | class | why |
|---|---|---|
| `saved-views` | operator | filter values and search text — a customer's name is typical |
| `palette-usage` | operator | which screens and actions this person uses |
| `dashboard-layout`, `window-layout` | operator | how this person arranged their work |
| `tour-dismissals` | operator | the next person should be offered the tour |
| `table-preferences:*` | operator | one key per table |
| `theme` | device | describes the screen, not who is at it |
| `locale` (cookie) | device | the same, and not in storage at all |

**Cleared, not namespaced by user id.** A namespace keeps the previous operator's data at
rest on the shared machine — out of the next person's screens and in their devtools — and
needs the user id at every read, including those before anything knows who is signed in.
What an operator loses is only this browser's copy; a view that should follow its owner
belongs on a server, and that store is a deployment's to provide.

A new store adds its key to one of the registry's two lists, or
`tests/lib/browser-storage.test.tsx` fails on a writer it has not heard of.

**Sign-out is an action, never a link.** The account menu's *Sign out* was
`<Link href="/signin">`, and `proxy.ts` sends a signed-in visitor away from `/signin` — so for
as long as the panel had it, choosing *Sign out* returned the operator to the dashboard with
both session cookies set. Every gate was green; `e2e/auth.spec.ts` holds it now.

### The delivered session

Quarkino authenticates with `cookieAuth` — an HttpOnly `access_token`, login *"sets the
session cookies"*, and refresh is *"rotation with theft detection"*. That **cannot be satisfied
in a browser on the panel's origin**: its HttpOnly cookies are set for *its* origin, and a
browser on the panel's origin will not send them. Requiring the panel and the backend to share an origin would
make a deployment topology a rule of the panel. So the credential is held on **our** server.

- `src/lib/api/session/auth-handlers.ts` receives the credential at sign-in — from the backend's
  `Set-Cookie` — and keeps it in the panel's own two `__Host-` HttpOnly cookies. The backend's
  cookies are **read, not forwarded**.
- **Every data request goes through `/api/backend/…` on the panel's origin.**
  `src/lib/api/session/forward.ts` resolves the path onto the configured backend only (a path
  cannot reach another host), forwards an allowlist of request headers — never the browser's
  `cookie` or `authorization` — attaches the credential, refuses a cross-site write
  (`Sec-Fetch-Site`, then `Origin`), does not follow redirects, and never passes a backend
  `Set-Cookie` back.
- The refresh call is the backend's own contract: Quarkino reads its `refresh_token` cookie.
  Until the session proxy it was sent the marker `"1"`; fixtures accepted any credential at all, so it was
  not seen. The fixtures now check credentials by value.

The cost is a hop: every request traverses our server. Given that an operator here can refund
an order, the trade is not close.

**One refresh, however many requests noticed.** `RefreshCoordinator` shares a single in-flight
promise. Without it, a dashboard with nine widgets whose token expires sends nine refreshes —
and with rotation, the first invalidates the token the other eight are holding, so the backend
sees exactly what a stolen-token attack looks like and the panel logs the operator out for
being busy. A second 401 after a successful refresh ends the session rather than looping.
`AppApiProvider` builds the coordinator (`src/lib/api/react/session-refresh.ts`) and hands it to
`ApiClient` — the class existed long before anything constructed one. When the session ends,
the query cache and the panel's cookies are cleared and the current page is reloaded, so
`proxy.ts` records it as the return-to target on the way to `/signin`.

**Unless that would throw away what the operator typed.** A form that holds unsaved input
registers it (`src/lib/api/react/unsaved-work.ts`; `SchemaForm` does so by itself), and an
ended session then keeps the page: the panel's cookies are still cleared on the server at once,
but the cache and the page stay, and `SessionEndedDialog` says plainly that nothing was saved.
The way back is to sign in **in another tab** and continue here. Before continuing it shows
*who* is now signed in, because the tab keeps no record of who it belonged to — a session made
in another tab is whoever signed in there, and a form filled in as one operator must not be
sent as another without a person reading that line. Leaving is offered, named for its cost.

**The return path is a cookie, not a query parameter.** `?next=/somewhere` is the ordinary way
and it is an open redirect: attacker-supplied, kept in history, copied into referrers.
`safeReturnPath` accepts only a path on this origin and fails closed — absolute URLs,
`//evil.example`, `/\evil.example` and header-injection newlines all resolve to `/`.

**`proxy.ts` is a UX boundary, not a security one.** (Next 16 renamed the `middleware`
convention to `proxy`.) It knows only that a session cookie exists, never that it is valid. Getting past it is not authorisation, and no screen may treat
it as such.

Any **one-shot token for a WebSocket connection** is handled the same way. Such tokens:
- are requested at connect time, not held;
- are never logged or shown in the UI;
- are not reused after a reconnect — request a fresh one.

## XSS surfaces

A schema-driven panel has more than a static one:

- **`RICHTEXT`** — server-supplied HTML. Sanitise on render with an allowlist. `RICHTEXT`
  is the single most likely stored-XSS vector in Quarkino, because UGC and CMS content
  both flow through it.

  **Test the walk, not only the policy**. `sanitize.ts`'s policy was tested and its
  tree walk was not — "it cannot be exercised outside a browser" — and the walk had a hole:
  a child of an *unwrapped* tag moved up to an index the backward loop had already passed,
  so `<section><img src=x onerror=…></section>` came out with a live handler. jsdom has
  `DOMParser`, so `tests/html/sanitize-walk.test.tsx` runs every payload inside a wrapper;
  and `scripts/mutation.mjs` is what found it, by asking which lines no test would notice
  being wrong.
- **`URL` fields** — validate the scheme. `javascript:` in an `href` is still live.
- **Field metadata itself** — labels and help text come from the server and render as text,
  never as HTML.
- `dangerouslySetInnerHTML` appears five times, each with a string we construct or have
  sanitised: the pre-hydration theme script (root layout and `global-error.tsx`), the nonce
  bootstrap, the branding CSS (allowlist-parsed), and `RichTextView` (sanitised). A sixth needs
  a written justification — and gets past the content security policy only with the nonce.

## The content security policy

The second line behind the sanitiser, and the first behind everything else. Written by
`src/proxy.ts` per response from `src/lib/security/policy.ts`, which argues each directive in
its doc comment; the short version and the reasons that are easy to undo:

| directive | admits | why not more |
|---|---|---|
| `script-src` | the request's nonce, the theme script's SHA-256, `'strict-dynamic'` | no `'self'`: everything under `/api/backend/` is same-origin, and some of it is somebody's upload. No `'unsafe-eval'` outside `next dev` — the demo's world map needed it and was replaced instead |
| `style-src` | `'self'` and the nonce | every runtime `<style>` is handed the nonce: ApexCharts and Radix's scroll lock through `nonce-bootstrap.ts`, Tiptap, `input-otp` and Radix's `ScrollArea`/`Select` through `useNonce()`, FullCalendar by itself |
| `style-src-attr` | `'unsafe-inline'` | React writes `style="…"` on server-rendered elements and no nonce reaches an attribute. An attribute cannot hold a selector, so it cannot do the exfiltration a `<style>` element can |
| `img-src` / `media-src` | self, `data:`/`blob:`, the backend's and branding endpoint's origins, the deployment's list | an origin, never a scheme |
| `connect-src` | `'self'` | The browser never talks to the backend |
| `frame-src` | `https://www.youtube-nocookie.com`, and the deployment's list | `YouTubeEmbed` is the one third-party frame in the base, and it loads nothing until pressed |
| `frame-ancestors` | `'none'` unless the deployment lists who may frame it | clickjacking |

**A third party is loaded on intent, never on render.** The panel otherwise sets only
cookies it needs, so one component that let a third party set its own the moment it was drawn
would be the whole reason this panel would need a consent notice. `YouTubeEmbed` draws a facade — a
button on the panel's own surface and **no poster**, because a thumbnail from the video host is
itself the request being deferred — and mounts the player only on the press, from the
privacy-enhanced host. The next embed follows the same shape: no request until somebody asks.

**The theme script is admitted by hash, not only by nonce**, because `global-error.tsx` is a
client component that replaces the root layout and cannot read the request's nonce. The hash
is computed from the same constant both files render (`src/context/theme-init.ts`), so an
edit moves both together.

**A nonce cost no static page anything**: every page was already rendered per request (the
layout reads the locale cookie and resolves branding). Building the policy costs 3.8 µs per
request, measured, against a TTFB of about 6 ms.

The static headers — `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP,
`X-Frame-Options`, HSTS in production — go on every response through `next.config.ts`, because
the proxy never sees a static asset. An API response gets `default-src 'none'`. The console
gate fails on any violation (`e2e/fixtures.ts` listens for `securitypolicyviolation`), and
**`bypassCSP` is not the way to make a test pass**: `addTestStyle` carries the nonce instead.

## Stored secrets

A value the server will not send back in full comes in three shapes, measured across the spec
on 2026-09-27, and each has one control. **None of them is `PasswordInput`**, which is for a
password being typed. None is `MaskedInput` either, which is a format template.

| shape | where | control |
|---|---|---|
| **write-only**: a value exists, it is never shown, typing replaces it | 3 say so (*"omit `config.pass` to keep the stored password"*), and 17 more mask with no reveal, which is the same object on screen | `SecretField`. Build the payload with `withSecret`, because **an untouched secret is an absent key, never `""`**: an empty string erases it |
| **revealable on request** | a value masked unless the operator asks to reveal it | `SecretReveal`. Revealing is a request with loading, failure and a 403 drawn as a refusal. Hiding drops the value from memory |
| **shown once** | a credential issued a single time, such as an API token | `SecretOnce`. Escape and a click outside do nothing, and the way out is a ticked acknowledgement |

The hard rule for all three: **a revealed secret goes into text and nowhere else.** Not a URL,
a `title`, an `aria-label`, a `data-*` attribute, a log, an error or a visual baseline.
`CopyableValue` is refused here for exactly this, because it carries its value in a `title`.
`tests/components/secret-controls.test.tsx` walks every attribute of a revealed control, and
renders every catalogue cell to prove none shows a fixture secret.

None of them is in the `SchemaForm` registry, because the spec declares no secret field
type. A screen that needs one registers `SecretField` itself.

## Step-up

The backend can demand a fresh factor before a sensitive action, and the panel owns the part
that does not vary. **Every `useApiMutation` can be asked**, so no screen has to remember to. When the action fails with what the configured `StepUpAdapter`
recognises, `StepUpDialog` asks **over** the form that asked, the form stays mounted with what
was typed, and the same mutation runs again with the same variables.

- **It is not `ConfirmDialog`.** That asks *are you sure*; this asks *are you you*, and a wrong
  answer is a retry — the server's words, *N attempts left* when it says so, and a countdown on
  the button when it sends a wait — never a toast and never a way out.
- **The factor lives in the dialog's state and nowhere else**, and a refused one is cleared. The
  grant never reaches the browser: Quarkino's is a cookie.
- **Twice at most.** A grant can lapse before the re-run; the dialog says so and asks once more.
  A second lapse fails the action with its own error rather than looping.
- **Nothing is left waiting.** Two actions asking at once share one dialog and one answer, and a
  gate that unmounts answers *no* — an ask nobody answers is a mutation pending for ever.
- **Recognising the demand is the adapter's job**: Quarkino's is a 403 `STEP_UP_REQUIRED`, in
  `src/lib/api/adapters/quarkino-step-up.ts`.

## PII and error output

- Never log request/response bodies containing user data. Quarkino handles real people:
  profiles, addresses and orders.
- Show `AppError.message` and `requestId`. Do **not** render `details` blindly — it can carry
  internal field names, and a backend may include a `debug` stack trace outside production.
  Strip `debug` at the adapter so it can never reach a screen.
- Analytics and error reporting get scrubbed payloads, or none. Error reporting has one seam
 : `src/config/error-reporting.ts` receives an `ErrorReport` that
  `src/lib/errors/report.ts` built field by field. It has no headers and no query string, and
  URLs' queries and JWT-shaped strings are scrubbed out of the message and the stack. **Add
  fields to that builder, never to a reporter**: a reporter that reads `document.cookie` or
  the request has stepped around the allowlist.

## Dependencies

`npm ci` runs with `--no-audit`, deliberately: an audit inside the install makes the install
depend on the registry's advisory service. So the question is asked once, by the `audit` job,
through `npm run audit:deps`. The policy lives in `scripts/audit-policy.mjs`, where a test
holds every branch:

- **What ships fails at high.** A high or critical advisory reachable from a production
  dependency (`npm audit --omit=dev`) fails the job. Moderate and low are printed and pass.
- **What does not ship is reported and never fails.** A dev-only advisory reaches a
  developer's machine and CI, not an operator. A gate that blocks a merge over a code
  generator's transitive dependency with no fix is a gate that gets switched off. Read the
  report anyway: CI holds the repository.
- **A finding with no fix is recorded, not silenced**, in `audit-exceptions.json`, on
  `a11y-suppressions`' terms: `{ advisory: "GHSA-…", package, reason, expires }`. An expired
  record fails, and so does one no advisory matches or one that expires more than 90 days out.
  A record is a decision somebody makes again, not a switch.
- **"Could not reach the registry" is not a finding.** A refused connection, an unresolvable
  host, a 5xx or a 429 exits 3, which the job may fail without blocking a merge. Any answer the
  registry does give is judged. A 4xx is the registry refusing on its merits, and fails.

A fix that changes the lockfile is made with the npm the CI image carries, or `npm ci` refuses
the lockfile before any gate runs.

## Uploads

Quarkino's `admin-upload-policies` defines counts, byte bounds, allowed types and renditions.
Enforce them client-side for feedback, and still handle the server's rejection — a
client-side check is a courtesy, never a control.

## The elevated tiers

See `super-admin-experience`. The rule that matters here: a super-admin must not be able to
*discover* developer-tier controls by reading the bundle. Tier-gated screens are
route-level and their data comes from the server, not a client flag.

## Related

- Where errors are normalised (and `debug` stripped): `data-layer`.
- Tier boundaries: `super-admin-experience`.
