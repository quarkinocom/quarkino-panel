/**
 * The square box an icon sits in, drawn five times in this repository.
 *
 * `EmptyState`, `ErrorState`, `DropZone`, the `Modal`/`AlertDialog` medallion
 * and the dashboard's metric cards all draw the same object: a shrink-proof
 * square that centres a glyph. They differed only in size and colour, which is
 * legitimate — and in **corner**, which is not. Four were 6px and the
 * dashboard's was 8px, and the owner spotted it on the screen before any rule
 * did, because `check-radius.mjs` can prove a corner is one of the four roles
 * and cannot prove it is the *right* one of the four.
 *
 * That gap is not closable by a scanner, so it is closed the way the earlier fixes
 * closed the field box and the panel ground: the shape stops being written
 * five times. `ICON_HALO` carries the layout and the corner; the caller keeps
 * its own size and its own fill, because those are real differences.
 *
 * It is a `.ts` beside the primitives rather than a component, on
 * `NOT_A_PRIMITIVE`'s terms: it takes no props and renders nothing.
 */
export const ICON_HALO = "rounded-control flex shrink-0 items-center justify-center";
