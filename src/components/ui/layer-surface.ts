/**
 * The ground every floating panel in this panel is drawn on.
 *
 * Five surfaces had it written out by hand — the menus through `menu-parts.tsx`,
 * `Popover`, `HoverCard`, `Select`'s list and `Combobox`'s — and the argument
 * for one declaration is not that a string was repeated. It is the history.
 *
 * Every one of them needed a cap against the room Radix measures between the
 * trigger and the viewport edge, and it arrived in **four separate commits**,
 * each after somebody found the same defect over again:
 *
 *     menu-parts            5228cba  Give the menus real semantics…
 *     select and combobox   0c67bcd  Add the two pickers a native select cannot be…
 *     popover               66e3263  Give Popover the sections its six treatments kept rebuilding…
 *     hover-card            fb8a071  Give HoverCard the picture treatment, and a corner that clips it
 *
 * `popover.tsx`'s own comment says it *"was the one popper surface here with no
 * ceiling"*, and `hover-card.tsx` says the same thing about itself one commit
 * later. The same fault appears once more in the other axis: `Select` had a
 * height cap and no width cap, and a long option could make a list wider than
 * the screen.
 *
 * **The cap itself is deliberately not in here.** Radix publishes a differently
 * named variable per primitive — `--radix-popper-available-height`,
 * `--radix-select-content-available-height`,
 * `--radix-hover-card-content-available-height`,
 * `--radix-popover-content-available-height` — so a shared class naming one of
 * them would emit no CSS on the other four and look exactly like a fix. That is
 * the `py-1.125` failure this repo has already had. Each surface writes its own
 * cap, beside the name of the variable it uses.
 *
 * So are padding and width, because those are what the five *are*: a menu is
 * `p-1.5` over a `min-w-44` floor, a hover card is `p-4` at a fixed `w-72`, a
 * popover pads per section, a select takes its floor from the trigger and a
 * combobox takes its exact width from it.
 *
 * Five rather than the four named. `Combobox`'s list was found while doing
 * the work — and note that its *field box* stays its own copy for three written
 * reasons, while its list has nothing to differ about. The same component can
 * be a deliberate outlier in one place and an ordinary member in another.
 *
 * **`Tooltip` is not one of these and must not become one.** It is an inverted
 * bubble — `bg-foreground text-surface`, `rounded-control`, no border — a different
 * object rather than a variant: a hint is read *against* the interface, and a
 * panel is read as part of it. `TourProvider`'s scrim and highlight ring and
 * `SortableList`'s drag overlay are on this layer too and are not panels
 * either; they carry `z-overlay` alone, which is the scale doing its job.
 *
 * **`rounded-surface` rather than `rounded-panel`, and there is a reason.** A panel's
 * rows sit flush inside its padding, so the two corners are concentric: the row
 * radius wants to be the panel's minus the padding. At `rounded-panel` + `p-1.5` +
 * a `rounded-control` row that came out exactly — 12 − 6 = 6 — and tightening the
 * scale by one step would have left the panel at 8px with 6px rows still inside
 * it, 4px too round for the gap. Moving the panel up one step keeps it at 12px,
 * so the relationship holds untouched while everything else tightens, and as a
 * side effect a floating panel and a `Card` now carry the same corner where the
 * card used to be 4px rounder.
 *
 * That is one edit rather than five because this constant exists, which is
 * about as direct a demonstration of that as the work is going to produce.
 *
 * **The motion is in here too**, for the same reason: five surfaces
 * that open are five surfaces that should open the same way. `surface-motion`
 * is defined in `globals.css`. The menus add `surface-motion-quick`.
 */
export const LAYER_SURFACE =
  "z-overlay rounded-surface border border-border bg-surface shadow-theme-lg surface-motion";
