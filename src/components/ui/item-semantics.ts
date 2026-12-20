/**
 * The half of `Item` that can be silently wrong: which elements a row is made
 * of.
 *
 * Split out on `card-semantics.ts`'s precedent, and for the same reason. A
 * class string can be reviewed by looking at it; *"is this a valid list, and
 * does a screen reader count the rows in it"* cannot — jsdom lays nothing out
 * and has no accessibility tree, so the question a component test can ask is
 * "did a `<li>` render", not "was it allowed to". Here it is a function of two
 * booleans, and `item-semantics.test.ts` runs without a DOM.
 *
 * Nothing here imports React.
 */

/** The three grounds a row can sit on. `plain` draws none. */
export type ItemVariant = "plain" | "outline" | "muted";

export const ITEM_VARIANTS: readonly ItemVariant[] = ["plain", "outline", "muted"] as const;

/**
 * Row density.
 *
 * Two, not four. `operator-experience` is the argument for having the axis at
 * all — somebody clearing a queue all day reads more rows per screen than
 * somebody glancing at a summary — and it is also the argument against a third
 * value nobody can tell from its neighbours.
 */
export type ItemSize = "sm" | "md";

export const ITEM_SIZES: readonly ItemSize[] = ["sm", "md"] as const;

/**
 * The element that makes a row a member of its list, when the row itself
 * cannot be it. `null` means the row *is* it.
 */
export type ItemWrapper = "li" | null;

/**
 * What the row's own props and classes land on. `slot` is Radix's `Slot` — the
 * caller's element, merged.
 */
export type ItemElement = "li" | "div" | "slot";

export interface ItemSemanticsInput {
  /** Whether an `ItemGroup` is an ancestor. Read from context, never a prop. */
  inGroup?: boolean;
  /** Render the caller's element instead of this one, merging onto it. */
  asChild?: boolean;
  /** The whole row is one target. */
  interactive?: boolean;
  /** Only meaningful on the interactive form; a static row cannot be disabled. */
  disabled?: boolean;
}

export interface ItemSemantics {
  wrapper: ItemWrapper;
  element: ItemElement;
  /** Emitted only where it is true. `aria-disabled="false"` is noise. */
  ariaDisabled?: true;
}

/**
 * Which elements a row is, given where it sits and what the caller handed it.
 *
 * Three rules, and each one exists because its opposite produces markup a
 * browser accepts and a screen reader miscounts.
 *
 * **1. A row inside a group is an `<li>`; a row on its own is a `<div>`.** Not
 * a constant either way. A `<div>` between a `<ul>` and its rows means the list
 * announces *"list, 0 items"* over however many are visible — which is what the
 * source this was ported from did, twice over: shadcn's `ItemGroup` is a
 * `<div role="list">` whose `Item` carries no `role="listitem"`, and the block
 * then wrapped every row in a bare `<div key={…}>` so a separator had somewhere
 * to live. An `<li>` outside a list is the same invalidity pointed the other
 * way.
 *
 * **2. `asChild` composes with that rather than overriding it.** The tempting
 * implementation — hand the whole element over to `Slot` — turns a row that is
 * a link into `<ul> → <a>`, which is rule 1 again by a different route. So
 * inside a group the `<li>` stays and the caller's element renders **inside**
 * it: the list keeps its item, and the item holds the control. Outside a group
 * there is nothing to preserve and the slot is the row.
 *
 * **3. `disabled` says so only where something can be disabled.** A static row
 * has no target to take out of the tab order, and `aria-disabled` on a `<div>`
 * nobody can reach announces that something unreachable is unavailable —
 * `card-semantics.ts` reached the same conclusion about the same prop.
 */
export function itemSemantics({
  inGroup = false,
  asChild = false,
  interactive = false,
  disabled = false,
}: ItemSemanticsInput = {}): ItemSemantics {
  return {
    wrapper: asChild && inGroup ? "li" : null,
    element: asChild ? "slot" : inGroup ? "li" : "div",
    ...(interactive && disabled ? { ariaDisabled: true as const } : {}),
  };
}
