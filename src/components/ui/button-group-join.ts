/**
 * How a run of controls is joined into one, in logical properties.
 *
 * Split from `button-group.tsx` for the reason `toolbar-hint.ts` and
 * `status-readout-side.ts` were split from theirs: this is the half that can be
 * silently *wrong*. jsdom lays nothing out, so a test cannot be asked where a
 * corner ended up — but it can be asked which corner was named, and that is the
 * whole of the defect this component was ported away from.
 *
 * All eight source blocks do the joining at the call site and all of them do it
 * physically: `rounded-l-control! rounded-r-none!` on the first segment,
 * `rounded-none!` in the middle, `border-r-0` to collapse the shared edge. None
 * of that errors in a right-to-left panel. It rounds the wrong end of the
 * control, which is the failure `a11y-rtl` exists for and the one no screenshot
 * taken in English will ever show.
 *
 * **`scripts/check-logical-properties.mjs` could not see this file** until it
 * was extended past `.tsx` — a scanner that reads only components cannot read
 * the module a component was told to put its direction logic in. It reads both
 * now, and `tests/components/button-group-join.test.ts` asserts the absence of a
 * physical direction here directly as well, because a rule this file exists to
 * hold should not be proved only by a sweep somewhere else.
 */

export type ButtonGroupOrientation = "horizontal" | "vertical";

/**
 * Where a segment sits in the run.
 *
 * `only` is not a formality. Block 91 recomputed its last segment's radius from
 * whether a *later sibling was about to render* — the call site deciding what
 * its neighbour would do. Naming the four positions is what lets the group
 * answer that for itself.
 */
export type SegmentPosition = "only" | "start" | "middle" | "end";

export function segmentPosition(index: number, count: number): SegmentPosition {
  if (count <= 1) return "only";
  if (index === 0) return "start";
  if (index === count - 1) return "end";
  return "middle";
}

/**
 * The corners a segment keeps.
 *
 * Deliberately **disjoint**: the start position names only the start corners and
 * the end position only the end ones, so a lone segment — which is both the
 * first child and the last — receives their union and comes out rounded on all
 * four without any rule knowing it is alone. That property is the one block 91
 * hand-computed and got wrong, and `radius(only)` being exactly
 * `radius(start) + radius(end)` is what the test holds.
 *
 * Written out per orientation rather than derived, because Tailwind reads class
 * names out of the source as literal text: a string this file assembled at
 * runtime would produce no CSS at all. `toggle-group.tsx` records the same
 * constraint about its twelve tone pairs, and a utility that emitted nothing is
 * one of the three defects in this repo that were visible only in a computed
 * style.
 *
 * The axis is the group's own — a horizontal run rounds its inline ends, a
 * vertical run its block ends. That second half is the bug the source never had
 * the chance to ship, because none of the eight blocks was ever vertical.
 */
const RADIUS: Record<ButtonGroupOrientation, Record<SegmentPosition, string>> = {
  horizontal: {
    only: "rounded-s-control rounded-e-control",
    start: "rounded-s-control",
    middle: "",
    end: "rounded-e-control",
  },
  vertical: {
    only: "rounded-t-control rounded-b-control",
    start: "rounded-t-control",
    middle: "",
    end: "rounded-b-control",
  },
};

export function segmentRadius(
  orientation: ButtonGroupOrientation,
  position: SegmentPosition,
): string {
  return RADIUS[orientation][position];
}

/**
 * The pull that makes two adjacent edges read as one line.
 *
 * Every segment draws its own 1px edge, so an unadjusted run shows 2px between
 * each pair and 1px at the two ends — visibly heavier inside than out. One
 * pixel back along the group's own axis collapses them.
 *
 * Logical again: `-ms-px`, never `-ml-px`, because in a right-to-left group the
 * segment behind this one is the one on the right.
 */
const COLLAPSE: Record<ButtonGroupOrientation, string> = {
  horizontal: "-ms-px",
  vertical: "-mt-px",
};

export function segmentCollapse(orientation: ButtonGroupOrientation): string {
  return COLLAPSE[orientation];
}

/**
 * What a separator adds back, so the segment after it does not swallow it.
 *
 * A separator is one pixel wide and every segment is pulled one pixel back, so
 * the segment following a separator would land on top of it — and, being later
 * in the DOM, paint over it. The rule would simply vanish, which is a defect
 * that looks like a component nobody bothered to draw.
 *
 * The fix is not a specificity fight over which margin wins. It is that the
 * separator carries the opposite margin on its far side, cancelling its
 * neighbour's pull exactly. So a separator *does* still collapse onto the edge
 * behind it — replacing that edge with itself, which is what a stronger
 * division should look like — and the segment after it sits flush.
 *
 * Block 90 arrives at the same place with three overlapping hacks at once: a
 * separator, `border-r-0` on every button in the group, and `border-l` put back
 * on the trigger.
 */
const CLEARANCE: Record<ButtonGroupOrientation, string> = {
  horizontal: "me-px",
  vertical: "mb-px",
};

export function separatorClearance(orientation: ButtonGroupOrientation): string {
  return CLEARANCE[orientation];
}

/**
 * A separator runs across the group, never along it.
 *
 * Obvious put this way and easy to get wrong put as code, because the same word
 * means both things in the two places: `Separator` names its own long axis
 * `orientation`, and a *horizontal* group takes a *vertical* rule. The source
 * never had to name it — shadcn's `ButtonGroupSeparator` is hardcoded vertical,
 * which is right until the first vertical group.
 */
export function separatorOrientation(orientation: ButtonGroupOrientation): ButtonGroupOrientation {
  return orientation === "horizontal" ? "vertical" : "horizontal";
}

/** The attribute the container's rules find a separator by. */
export const SEPARATOR_SLOT = "button-group-separator";

/**
 * Everything the container needs, as rules aimed at its direct children.
 *
 * Applied as CSS on the group rather than cloned onto each child, and that is a
 * decision rather than a shortcut. Three of the eight blocks put the joined
 * control inside a `<DropdownMenu>` or a `<Select>` — Radix roots that render no
 * DOM node of their own and accept no `className`. Cloning would hand the radius
 * to a component that discards it, silently, in exactly the cases this component
 * exists for. `:first-child` and `:last-child` see straight through them,
 * because the trigger's button *is* the direct child.
 *
 * It also removes the bug block 91 wrote around: the rules re-evaluate when a
 * trailing segment appears or leaves, so no call site ever has to know whether
 * it is currently last.
 *
 * **Spelled out, not assembled**, and this file was the one that had to learn
 * it twice. The tables above are already written per orientation because
 * Tailwind reads class names out of the source as literal text — and then the
 * first version of this function built the *selector* half at runtime anyway,
 * with `[&>${selector}]:${utility}`. The build emitted nothing at all for the
 * five rules that matter: no radius on either end, no collapse, no clearance.
 * A group with an unbroken border and four square corners is a thing you have
 * to be looking at the CSS to explain, and it is the same defect as
 * `py-1.125` and as `--font-*: initial` wiping `font-mono` — a utility that
 * was never a utility.
 *
 * So the rules are literals, and the price is that a value now appears twice:
 * once in the table a function returns, once in the string the sheet is built
 * from. `tests/components/button-group-join.test.ts` holds them together —
 * every literal must contain what its function returns, for both orientations.
 * That is a real assertion about a real drift, which is more than the derived
 * version ever had.
 */
const RULES: Record<ButtonGroupOrientation, readonly string[]> = {
  horizontal: [
    // Square everything, then hand the two ends their corners back. A lone
    // segment matches both and comes out rounded all round; nothing has to ask
    // how many segments there are.
    "[&>*]:rounded-none",
    "[&>*:first-child]:rounded-s-control",
    "[&>*:last-child]:rounded-e-control",
    "[&>*:not(:first-child)]:-ms-px",
    "[&>[data-slot=button-group-separator]]:me-px",
    /**
     * The focused segment comes forward.
     *
     * With the edges collapsed, a neighbour paints over the focus outline — and
     * `Button`'s sits 2px *outside* its own box, so on a middle segment two of
     * its four sides disappear entirely. `z-raised` from the one scale in
     * `globals.css`; `check-z-index` refuses a number here and is right to.
     */
    "[&>*:focus-visible]:z-raised",
  ],
  vertical: [
    "[&>*]:rounded-none",
    "[&>*:first-child]:rounded-t-control",
    "[&>*:last-child]:rounded-b-control",
    "[&>*:not(:first-child)]:-mt-px",
    "[&>[data-slot=button-group-separator]]:mb-px",
    "[&>*:focus-visible]:z-raised",
  ],
};

export function joinRules(orientation: ButtonGroupOrientation): string[] {
  return [...RULES[orientation]];
}
