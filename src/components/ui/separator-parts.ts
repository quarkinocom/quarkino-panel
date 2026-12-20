/**
 * The half of `separator.tsx` that can be *wrong* rather than merely plain.
 *
 * Split out for the reason `breadcrumb-trail.ts` and `status-readout-side.ts`
 * were: jsdom lays nothing out, so a component test cannot be asked which side
 * of a label the rule ended up on — but it can be asked what these functions
 * decide, and that is where the mistake worth catching lives. A labelled
 * separator aligned to the start draws its rule on the *trailing* side; get
 * that backwards and the Persian panel is mirrored-wrong with no error
 * anywhere.
 *
 * The class strings live here too, so the component reads as structure and the
 * lookup is one table a person can check against the token layer.
 */

export type SeparatorOrientation = "horizontal" | "vertical";

/** The line's treatment. Three, from the nine source blocks. */
export const SEPARATOR_VARIANTS = ["solid", "dashed", "gradient"] as const;
export type SeparatorVariant = (typeof SEPARATOR_VARIANTS)[number];

/**
 * Where content sits along the rule.
 *
 * Named logically and meaning different physical things in each orientation:
 * on a horizontal rule `start` is the left in English and the right in
 * Persian; on a vertical one it is the top in both. The source wrote this as
 * `pl-2` / `pr-2` and as *Top* / *Center* / *Bottom*, which is two vocabularies
 * for one idea and one of them mirrors wrong.
 */
export const SEPARATOR_ALIGNS = ["start", "center", "end"] as const;
export type SeparatorAlign = (typeof SEPARATOR_ALIGNS)[number];

/**
 * Which rule segments a labelled separator draws.
 *
 * `lead` is the segment before the content in reading order and `trail` the one
 * after it, so flex order does the mirroring and nothing here names a side.
 * Aligning content to the start means there is nothing before it — the rule is
 * all on the other side, which is what makes it read as a heading for what
 * follows rather than as a divider with a caption.
 */
export interface SeparatorSegments {
  lead: boolean;
  trail: boolean;
}

export function separatorSegments(align: SeparatorAlign): SeparatorSegments {
  return {
    lead: align !== "start",
    trail: align !== "end",
  };
}

/**
 * The rule itself, per orientation and treatment.
 *
 * `border-strong` and not `border`, for the reason already recorded in the
 * menus: laid on `surface` in the dark theme the plain border token measures
 * 1.08:1 and is not a line at all.
 *
 * One weight throughout. The sources drew the dashed and icon rules at
 * `border-b-2` and the solid one at 1px, which makes the same divider change
 * thickness depending on which treatment somebody picked.
 *
 * `bg-linear-to-r` is a physical direction and is deliberate. The gradient is
 * symmetric — transparent, colour, transparent — so mirroring it produces the
 * identical rule, the way `breadcrumb-trail.ts` records that a slash and a dot
 * do not mirror while a chevron does. The vertical form runs on the block axis,
 * which never mirrors.
 */
const RULE: Record<SeparatorOrientation, Record<SeparatorVariant, string>> = {
  horizontal: {
    solid: "h-px w-full bg-border-strong",
    dashed: "h-0 w-full border-b border-dashed border-border-strong",
    gradient: "h-px w-full bg-linear-to-r from-transparent via-border-strong to-transparent",
  },
  vertical: {
    solid: "w-px h-full bg-border-strong",
    dashed: "w-0 h-full border-s border-dashed border-border-strong",
    gradient: "w-px h-full bg-linear-to-b from-transparent via-border-strong to-transparent",
  },
};

export function separatorRuleClass(
  orientation: SeparatorOrientation,
  variant: SeparatorVariant,
): string {
  return `shrink-0 ${RULE[orientation][variant]}`;
}

/**
 * The least of the rule that has to survive a label longer than the row.
 *
 * Found by looking rather than by any gate: a rule segment is `flex-1`, so its
 * basis is zero, and a flex item with a zero basis takes no share of the
 * shrinking. Hand a labelled separator a sentence and the label absorbs the
 * entire overflow on its own — it wraps, correctly, and the rules end up
 * exactly nought pixels wide. Every gate passed a separator with no line in it.
 *
 * A floor rather than a larger basis, because a basis big enough to matter is
 * also a basis that pushes the label off centre when there is plenty of room.
 * The floor only binds in the case that broke.
 */
export function separatorSegmentClass(orientation: SeparatorOrientation): string {
  return orientation === "horizontal" ? "flex-1 min-w-6" : "flex-1 min-h-6";
}

/**
 * How the content sets itself when it wraps.
 *
 * On a horizontal rule this follows the alignment: content pushed to the start
 * that then centres its own second line reads as neither. `text-start` and
 * `text-end`, so it mirrors with the panel.
 *
 * On a vertical rule it does not follow the alignment at all, and that is the
 * fact worth writing down: `align` there runs on the *block* axis — top,
 * middle, bottom — while the label's own lines set on the inline one. Wiring
 * one to the other would put a bottom-aligned label's text against the panel's
 * trailing edge for no reason anybody could name.
 */
const CONTENT_ALIGN: Record<SeparatorAlign, string> = {
  start: "text-start",
  center: "text-center",
  end: "text-end",
};

export function separatorContentClass(
  orientation: SeparatorOrientation,
  align: SeparatorAlign,
): string {
  return orientation === "horizontal" ? CONTENT_ALIGN[align] : "text-center";
}

/**
 * Which axis the entrance scales on.
 *
 * Both keyframes are registered in `globals.css` beside `collapse-open` and
 * `dialog-panel-in`, so the one global `prefers-reduced-motion` block switches
 * them off with everything else and no component has to opt in. The source
 * animated this in JavaScript, which writes inline styles frame by frame that
 * the block cannot reach — the same finding `status-readout.tsx` already
 * records.
 *
 * Named for the axis rather than for the orientation, because a horizontal rule
 * grows along the *inline* axis and that is the fact the keyframe encodes.
 */
export function separatorRevealClass(orientation: SeparatorOrientation): string {
  return orientation === "horizontal"
    ? "animate-separator-reveal-inline"
    : "animate-separator-reveal-block";
}
