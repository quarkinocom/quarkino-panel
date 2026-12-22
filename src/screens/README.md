# Screens

One folder per screen of the panel. A screen is a design's spec turned into four files, and
drawn by `PageFromSpec` (`src/lib/pages/`).

| File                | What it holds                                                         | Written by |
| ------------------- | --------------------------------------------------------------------- | ---------- |
| `convert.json`      | The decisions: addresses, what is left out and why, words of our own  | you        |
| `config.ts`         | The page: views, columns, fields, actions, dialogs                    | the script |
| `binding.ts`        | Which response and request field each of those is                      | you        |
| `<Name>Screen.tsx`  | The component a route renders                                         | you        |

The words go to `screens.<id>` in `messages/en.json` and `messages/fa.json`, by the script.

## Adding one

1. Start `src/screens/<id>/convert.json` with where each view lives:
   `{ "paths": { "list": "/things", "detail": "/things/[id]" } }`. The first view's path is the
   one the navigation has for the screen.
2. Run the converter on the design's spec:

   ```bash
   ./scripts/with-node.sh node scripts/convert-screen.mjs <path/to/spec.json>
   ```

   It fails on an operation the contract does not have, a permission that disagrees with it, a
   sample left in the text, and anything nothing draws yet. Settle each in `convert.json`:
   - `omit`: `{ "at", "why" }` leaves a part out. The reason is required.
   - `kinds`: `{ "at", "kind", "why" }` draws a field or a column as another kind than the
     spec's.
   - `perms`: `{ "at", "why" }` keeps the contract's permission where the spec draws another.
   - `ops`: `{ "at", "op", "why" }` gives an action the operation it really does where the spec
     names another, so it asks for that operation's permission. `at` is spelled as the error
     names it, as `views.hub.tabs.1.blocks.0.rowActions.0`.
   - `add`: `{ "to", "index", "entry", "why" }` puts in what the contract needs and the spec
     forgot. `to` is a list in the spec, as `views.form.sections.0.fields`.
   - `text`: `{ "<at>": ["fa", "en"] }` replaces words, with `{name}` for a value.
   - `words`: words the binding needs and the spec does not have.
   - `ids`: a better id than the one read off the English label.
   - `editPaths`: a form's second address, for editing a record.
   - `custom`: `{ "at", "why" }` for a view drawn by hand.

   Never edit `config.ts` or `screens.<id>` in the messages; change `convert.json` and run it
   again.
3. Write `binding.ts`. Type each record with `Answer<"operationId">`, `Row<…>` and `Body<…>` from
   `@/lib/api/shapes`, so a field the contract does not have does not compile. A column the
   contract cannot fill is left out in `convert.json`, never invented.
4. Write `<Name>Screen.tsx` and a `page.tsx` for every path under `src/app/(admin)/`. The page
   wraps the screen in `<RouteMessages namespaces={["screens.<id>"]}>`: the browser is given the
   `screens` namespace only by the page that reads it, and `check-route-messages.mjs` (in `lint`)
   fails a page that names too few or too many; `--write` fixes it. Name the
   first path segment in `PROTECTED` (`src/proxy.ts`) if it is new. A route with a `[param]` goes
   in `ROUTE_EXCLUSIONS` (`e2e/a11y-suppressions.ts`), and `e2e/screens.spec.ts` opens it.
5. Add `src/lib/api/fixtures/screen-<id>.ts`, a line in `fixtures/screens.ts`, its exchanges in
   `tests/contract/screen-fixtures.test.ts`, and the permissions it needs in `fixtureAccess`
   (`fixtures/upstream.ts`).
6. `tests/screens/screens.test.tsx` finds the folder by itself and checks the binding, the words,
   the routes and the menu. Add a test of the screen's own for what it does with an answer.

## What a binding can do besides read a field

- **A list the server answers whole** takes `pick`. Its search and filters then run here:
  `searchText` says what a search looks in, and a filter's `holds` whether a row is asked for.
  Rows a `pick` builds go through `perAnswer`, so the table sees the same ones on every render.
- **An operation that only searches** takes `needsSearch`, the word shown until something is typed.
- **A field with too many choices to list** takes `choices.search`: the operator types, and
  `first` is what is offered before that.
- **A form that starts from another record** takes `from`, and an action's `query` carries the
  record there in the address.
- **A field that is there only sometimes** takes `when`, which reads the rest of the form. While it
  says no, the field is neither drawn nor checked nor sent.
- **A refusal that a second yes gets past** goes in the edit's `asksAgain`, by the error's key. The
  dialog it names is opened with an `AskedAgain`: the record, what the form sent, and the reason.
- **A toast that counts what the answer says** takes the dialog's `answered`.
- **A column that holds an id** takes `names`, the operation that knows what the id is called.
- **Rows that can be done together** take `bulk`: the server's name for each act. The bar offers the
  ones the server says this operator may do, and says what came of each row.
- **A `toggle` column** names the two row actions that switch it. It asks what those ask, and
  moves once the server has answered.
- **An experimental operation** is offered to nobody until its id is in `experimentalOperations`
  (`src/config/backend.ts`), with the reason.

## Drawing something by hand

A view, a block or a dialog bound with `kind: "custom"` is a component of the screen's own.
`usePage()` gives it the page's words, its reads (`useRecord`) and its writes (`perform`), which
bring step-up and the re-reading of the page with them. `my-account` has one of each.
