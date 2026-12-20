/**
 * The generated client, kept behind a namespace.
 *
 * The generated file exports `paths`, `components` and `operations` under
 * generic names — importing them bare would collide with anything else of the
 * same name, and a namespace keeps every use of a backend shape visibly
 * labelled as one.
 *
 * `export type *` rather than `export *`: these are compile-time only, and
 * saying so here means a value import cannot creep in later without the
 * statement itself having to change.
 *
 * **Only the adapters in `src/lib/api/` may import this.** Everything above
 * them speaks `ListQuery` and `AppError` and does not know which backend is
 * answering — that is the whole point of `data-layer`, and
 * `scripts/check-api-boundary.mjs` enforces it.
 */
export type * as Quarkino from "./generated/quarkino";
