/**
 * What DropdownMenu, ContextMenu and Menubar share.
 *
 * These live in one file rather than being pasted into three because a menu
 * that looks different depending on how it was opened is a defect, not a
 * variant. A right-click menu and a row-action menu offering the same commands
 * must read as the same object to the operator.
 *
 * Note `data-[highlighted]` rather than `hover:`. Radix sets that attribute for
 * both pointer and keyboard focus, so the highlight follows the arrow keys. A
 * menu styled with `hover:` alone looks inert to anyone navigating by keyboard
 * — which is the operator this panel is built for.
 */
import { LAYER_SURFACE } from "@/components/ui/layer-surface";

/** The floating surface. Shared by menu content and submenu content. */
export const menuContentClass = [
  LAYER_SURFACE,
  // Its own: the padding a list of rows needs, a floor so a menu of two short
  // words is not a sliver, and the scroll the height cap below turns growth
  // into.
  "min-w-44 overflow-y-auto p-1.5",
  // A menu opens far more often than a popover and is read at once, so it
  // moves faster.
  "surface-motion-quick",
  // Radix measures the room between the trigger and the viewport edge and
  // publishes it here, so a long menu scrolls inside itself rather than running
  // off the bottom of the screen.
  "max-h-(--radix-popper-available-height)",
  /*
   * And the same measurement in the other axis, which was missing until recently.
   *
   * The height cap has been here since the menus were built and the width one
   * never was, so a menu was as wide as its longest label and nothing stopped
   * it. Measured while verifying `RecordActions`: one action worded as a
   * sentence — *"Move this record to the review queue and notify its owner"* —
   * gave a **440px** menu on a **375px** viewport in English, hanging off the
   * edge. In Persian the same sentence came to 350px and fitted, which is why
   * this had to be looked for in both locales rather than one: the defect was
   * invisible in the language the panel is mostly read in.
   *
   * The item wraps inside the cap rather than clipping. A truncated command is
   * a command nobody can read, and unlike a table cell a menu has room to grow
   * downward — where the height cap above already turns growth into a scroll.
   */
  "max-w-(--radix-popper-available-width)",
].join(" ");

/** One command. */
export const menuItemClass = [
  "relative flex w-full select-none items-center gap-3 rounded-control px-3 py-2 text-start",
  /*
   * 36px with a mouse and 44 under a finger — `responsive`'s floor, which this
   * class did not carry either.
   *
   * `pointer-coarse:` rather than the unconditional `min-h-11` that
   * `command-palette.tsx` and `combobox.tsx` use, and why was already decided
   * those two differ: a palette row is 44px on a desktop *deliberately*, and
   * making every menu in the panel taller for a mouse that never needed the
   * help would be a regression dressed as a fix.
   *
   * Here rather than in the three menus, for this file's whole reason: a menu
   * that is a different size depending on how it was opened is a defect.
   */
  "pointer-coarse:min-h-(--tap-target)",
  "text-theme-sm font-medium text-foreground-muted outline-none transition-colors",
  "data-[highlighted]:bg-surface-raised data-[highlighted]:text-foreground",
  "data-[state=open]:bg-surface-raised data-[state=open]:text-foreground",
  "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
].join(" ");

/**
 * A command that destroys something, and the reason it is here rather than in
 * one of the three menus.
 *
 * *Delete*, *Revoke*, *Sign out* — until recently every one of them read exactly like
 * *Rename*, and a command whose entire point is that it is not like the others
 * looking like the others is the defect. A source block asked for it on a
 * `DropdownMenu`; it belongs in this file because a row's *Delete* is usually
 * reached by right-click, and a menu that is dangerous one way and ordinary the
 * other is exactly what this module exists to prevent.
 *
 * The colour is on the text rather than the fill because an item is only
 * dangerous when chosen, not while sitting there — a red row in a list of four
 * reads as an error state.
 *
 * **`-strong` at rest as well as on highlight, and that was measured rather
 * than assumed.** The obvious spelling is `text-danger` resting and
 * `text-danger-strong` on the highlight fill, and it fails: against the menu's
 * own surface `--color-danger` is **4.83:1 in light and 4.24:1 in dark**, so
 * the resting state of the first version of this class was under the 4.5 bar in
 * one theme. `-strong` reads 6.57 and 5.72 there, and 6.05 and 4.96 on the
 * subtle fill the highlight paints. One token for both states, clearing AA in
 * all four combinations.
 *
 * The lesson is the one `StatusChip` already paid for — five of its six
 * tones failed until the semantic tier grew `-strong` — and the reason it had
 * to be measured again is that the tier is not ordered by contrast: in this
 * theme `--color-danger-strong` is *lighter* than `--color-danger`, so which of
 * the two wins depends on the surface, not on the name.
 */
export type MenuItemVariant = "default" | "destructive";

export const menuItemDestructiveClass = [
  "text-danger-strong",
  "data-[highlighted]:bg-danger-subtle data-[highlighted]:text-danger-strong",
].join(" ");

/**
 * A label that is a heading rather than an eyebrow.
 *
 * `menuLabelClass` below is an `eyebrow`, which is right for *ACCOUNT* over a
 * group of commands and wrong for the two things the blocks put in a label:
 * a person's name and a panel title. Uppercasing a name is a decision about
 * somebody's name. (In Persian neither applies: `eyebrow` resets itself for a
 * caseless, cursive script.)
 */
export const menuLabelHeaderClass =
  "px-3 py-2 text-theme-sm font-semibold text-foreground normal-case tracking-normal";

/** Reserves the indicator gutter that checkbox and radio items need. */
export const menuItemInsetClass = "ps-9";

/** The tick / dot slot, pinned inside the gutter the inset class reserves. */
export const menuIndicatorClass =
  "absolute start-3 flex h-3.5 w-3.5 items-center justify-center text-primary-strong";

/**
 * `border-strong`, not `border`. The plain border token is tuned for a
 * component's outer edge against the page; laid on `surface` in the dark theme
 * it measures 1.08:1, which is not a line, it is nothing. A divider inside a
 * surface takes the stronger step.
 */
export const menuSeparatorClass = "-mx-1.5 my-1.5 h-px bg-border-strong";

export const menuLabelClass =
  "px-3 py-1.5 text-theme-xs font-semibold eyebrow text-foreground-subtle";

/**
 * A keyboard hint pushed to the trailing edge. `ms-auto`, so it sits on the
 * correct side in both directions.
 *
 * The one tracking in the panel that is not an `eyebrow`: a shortcut is key
 * legends — ⌘, K, Shift — which are Latin in every locale, so there is no
 * cursive run in it to break.
 */
export const menuShortcutClass = "ms-auto text-theme-xs tracking-widest text-foreground-subtle";

/** A Menubar top-level trigger — a button in a bar, not an item on a surface. */
export const menubarTriggerClass = [
  "flex select-none items-center rounded-control px-3 py-1.5 text-theme-sm font-medium",
  "text-foreground-muted outline-none transition-colors",
  "data-[highlighted]:bg-surface-raised data-[highlighted]:text-foreground",
  "data-[state=open]:bg-surface-raised data-[state=open]:text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
].join(" ");

/**
 * Points at the submenu. This encodes a *direction*, so unlike a trash or user
 * icon it must mirror — and a transform is the one thing logical properties do
 * not cover, hence the explicit `rtl:` variant.
 */
export function SubmenuChevron() {
  return (
    <svg
      aria-hidden="true"
      className="ms-auto h-3.5 w-3.5 rtl:-scale-x-100"
      viewBox="0 0 16 16"
      fill="none"
    >
      <path
        d="M6 3.5L10.5 8L6 12.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The tick on a checked checkbox item. */
export function MenuCheck() {
  return (
    <svg aria-hidden="true" className="h-3.5 w-3.5" viewBox="0 0 14 12" fill="none">
      <path
        d="M12 1.5L5 10L2 6.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The dot on a selected radio item. */
export function MenuDot() {
  return (
    <svg aria-hidden="true" className="h-2 w-2" viewBox="0 0 8 8" fill="currentColor">
      <circle cx="4" cy="4" r="4" />
    </svg>
  );
}
