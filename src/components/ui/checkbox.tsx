"use client";

import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { cva } from "class-variance-authority";
import * as React from "react";

import { useFormField } from "@/components/ui/form-field";
import { CHECKBOX_CONTROL_SIZE, hitSlop } from "@/components/ui/hit-slop";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";

/**
 * The six semantic roles, and deliberately the same six `ToggleGroupItem` and
 * `StatusChip` already use.
 *
 * A tone here is **emphasis on a word that is already there**, never the
 * message itself. `a11y-rtl` forbids signalling by colour alone and a checkbox
 * has no room for the six distinguishable shapes `StatusChip` gets away with:
 * the tick is the tick. So a red box means nothing on its own, and the label
 * beside it has to say "Error" whether or not anyone can see the red.
 */
export type CheckboxTone = "primary" | "neutral" | "info" | "success" | "warning" | "danger";

/** Exported so a consumer can iterate them without re-deriving the list. */
export const checkboxTones: readonly CheckboxTone[] = [
  "primary",
  "neutral",
  "info",
  "success",
  "warning",
  "danger",
];

/**
 * Three treatments of one control.
 *
 * - `box` is the 20px square, and the default, and unchanged.
 * - `icon` replaces the square with a glyph the caller supplies — for a form
 *   choosing days, channels or severities, where a row of glyphs reads faster
 *   than a row of identical squares.
 * - `card` makes the whole surface the target, with the square tucked at the
 *   inline-end. For choosing among a handful of rich things: a person, a plan,
 *   a permission.
 */
export type CheckboxAppearance = "box" | "icon" | "card";

/* ---- The square ------------------------------------------------------ */

/**
 * The square's shape, shared by the two elements that can be one.
 *
 * A constant rather than a base in each `cva`, so a radius changed in one place
 * cannot leave a `card`'s tick box a different shape from a bare one.
 */
const BOX_SHAPE =
  "border-control border-border-strong flex h-5 w-5 shrink-0 items-center justify-center rounded-control transition-colors";

/**
 * The six tones of the square, written **twice**, and the duplication is
 * deliberate the way `toggle-group.tsx`'s twelve pairs are.
 *
 * A Tailwind `group-*` variant matches descendants and never the element
 * carrying the group, so where the square is drawn decides which form it needs:
 *
 * - `box` draws the square **as the root**, so it needs `data-[state=…]:`.
 * - `card` draws it as a child of the root, so it needs the `group-` form.
 *
 * One table was tried first, with the square always an inner element. It was
 * tidier and it cost something real: `e2e:visual` samples the `button` in each
 * cell, so with the paint moved off the root **five other entries** — DataTable,
 * SchemaForm, PermissionMatrix, TaxonomyField, CheckboxField — stopped
 * recording whether a checkbox was ticked at all. A snapshot that can no longer
 * tell a granted permission from a denied one is not a tidier snapshot.
 *
 * Neither table is assembled at runtime, for the reason `toggle-group.tsx`
 * gives: Tailwind reads class names out of the source as literal text, so a
 * string built in JavaScript produces no CSS.
 *
 * `neutral` has no `--color-on-neutral` because it is not a status — it
 * inverts, and `background` on `foreground` is what inverting already means in
 * both themes.
 */
const checkboxBoxRootVariants = cva(BOX_SHAPE, {
  variants: {
    tone: {
      primary: [
        "data-[state=checked]:border-primary",
        "data-[state=checked]:bg-primary",
        "data-[state=checked]:text-on-primary",
        "data-[state=indeterminate]:border-primary",
        "data-[state=indeterminate]:bg-primary",
        "data-[state=indeterminate]:text-on-primary",
      ],
      neutral: [
        "data-[state=checked]:border-foreground",
        "data-[state=checked]:bg-foreground",
        "data-[state=checked]:text-background",
        "data-[state=indeterminate]:border-foreground",
        "data-[state=indeterminate]:bg-foreground",
        "data-[state=indeterminate]:text-background",
      ],
      info: [
        "data-[state=checked]:border-info",
        "data-[state=checked]:bg-info",
        "data-[state=checked]:text-on-info",
        "data-[state=indeterminate]:border-info",
        "data-[state=indeterminate]:bg-info",
        "data-[state=indeterminate]:text-on-info",
      ],
      success: [
        "data-[state=checked]:border-success",
        "data-[state=checked]:bg-success",
        "data-[state=checked]:text-on-success",
        "data-[state=indeterminate]:border-success",
        "data-[state=indeterminate]:bg-success",
        "data-[state=indeterminate]:text-on-success",
      ],
      warning: [
        "data-[state=checked]:border-warning",
        "data-[state=checked]:bg-warning",
        "data-[state=checked]:text-on-warning",
        "data-[state=indeterminate]:border-warning",
        "data-[state=indeterminate]:bg-warning",
        "data-[state=indeterminate]:text-on-warning",
      ],
      danger: [
        "data-[state=checked]:border-danger",
        "data-[state=checked]:bg-danger",
        "data-[state=checked]:text-on-danger",
        "data-[state=indeterminate]:border-danger",
        "data-[state=indeterminate]:bg-danger",
        "data-[state=indeterminate]:text-on-danger",
      ],
    },
  },
  defaultVariants: { tone: "primary" },
});

/** The same square, drawn inside a `card` rather than as the control itself. */
const checkboxBoxVariants = cva(BOX_SHAPE, {
  variants: {
    tone: {
      primary: [
        "group-data-[state=checked]/checkbox:border-primary",
        "group-data-[state=checked]/checkbox:bg-primary",
        "group-data-[state=checked]/checkbox:text-on-primary",
        "group-data-[state=indeterminate]/checkbox:border-primary",
        "group-data-[state=indeterminate]/checkbox:bg-primary",
        "group-data-[state=indeterminate]/checkbox:text-on-primary",
      ],
      neutral: [
        "group-data-[state=checked]/checkbox:border-foreground",
        "group-data-[state=checked]/checkbox:bg-foreground",
        "group-data-[state=checked]/checkbox:text-background",
        "group-data-[state=indeterminate]/checkbox:border-foreground",
        "group-data-[state=indeterminate]/checkbox:bg-foreground",
        "group-data-[state=indeterminate]/checkbox:text-background",
      ],
      info: [
        "group-data-[state=checked]/checkbox:border-info",
        "group-data-[state=checked]/checkbox:bg-info",
        "group-data-[state=checked]/checkbox:text-on-info",
        "group-data-[state=indeterminate]/checkbox:border-info",
        "group-data-[state=indeterminate]/checkbox:bg-info",
        "group-data-[state=indeterminate]/checkbox:text-on-info",
      ],
      success: [
        "group-data-[state=checked]/checkbox:border-success",
        "group-data-[state=checked]/checkbox:bg-success",
        "group-data-[state=checked]/checkbox:text-on-success",
        "group-data-[state=indeterminate]/checkbox:border-success",
        "group-data-[state=indeterminate]/checkbox:bg-success",
        "group-data-[state=indeterminate]/checkbox:text-on-success",
      ],
      warning: [
        "group-data-[state=checked]/checkbox:border-warning",
        "group-data-[state=checked]/checkbox:bg-warning",
        "group-data-[state=checked]/checkbox:text-on-warning",
        "group-data-[state=indeterminate]/checkbox:border-warning",
        "group-data-[state=indeterminate]/checkbox:bg-warning",
        "group-data-[state=indeterminate]/checkbox:text-on-warning",
      ],
      danger: [
        "group-data-[state=checked]/checkbox:border-danger",
        "group-data-[state=checked]/checkbox:bg-danger",
        "group-data-[state=checked]/checkbox:text-on-danger",
        "group-data-[state=indeterminate]/checkbox:border-danger",
        "group-data-[state=indeterminate]/checkbox:bg-danger",
        "group-data-[state=indeterminate]/checkbox:text-on-danger",
      ],
    },
  },
  defaultVariants: { tone: "primary" },
});

/**
 * The glyph the tone colours when the control is on — and the label beside it.
 *
 * `-strong` and not the flat role, for the reason `status-chip.tsx` measured:
 * a status colour is designed as a fill, and set as small text it does not
 * clear AA. `neutral` has no `-strong` because it is not a status.
 */
const checkboxAccentVariants = cva("", {
  variants: {
    tone: {
      primary: "text-primary-strong",
      neutral: "text-foreground",
      info: "text-info-strong",
      success: "text-success-strong",
      warning: "text-warning-strong",
      danger: "text-danger-strong",
    },
  },
  defaultVariants: { tone: "primary" },
});

/**
 * The same six, applied to the text beside an `icon` control only once it is
 * on — so the resting row reads as one row rather than as six coloured things
 * competing for attention.
 */
const checkboxLabelVariants = cva("", {
  variants: {
    tone: {
      primary: "group-data-[state=checked]/checkbox:text-primary-strong",
      neutral: "group-data-[state=checked]/checkbox:text-foreground",
      info: "group-data-[state=checked]/checkbox:text-info-strong",
      success: "group-data-[state=checked]/checkbox:text-success-strong",
      warning: "group-data-[state=checked]/checkbox:text-warning-strong",
      danger: "group-data-[state=checked]/checkbox:text-danger-strong",
    },
  },
  defaultVariants: { tone: "primary" },
});

/**
 * The surface a `card` paints when it is on.
 *
 * `data-[state=checked]:` and **not** the `group-` form the box uses, because
 * here the styled element is the root — the element carrying the group, which
 * a `group-*` variant never matches. Written the wrong way it compiles, lints,
 * and simply never paints.
 */
const checkboxCardVariants = cva("", {
  variants: {
    tone: {
      primary: "data-[state=checked]:border-primary data-[state=checked]:bg-primary-subtle",
      // `surface-raised`, and the reason is a measurement rather than taste.
      // `surface-sunken` was the obvious pick — it is what `ToggleGroupItem`
      // tints a neutral item with — but that item sits *in* a sunken tray while
      // a card sits on the page, and in the dark theme `--color-surface-sunken`
      // and `--color-background` are the same value. So the selected card was
      // the page colour, one step **darker** than the unselected one beside it:
      // every other tone lifted on selection and neutral alone receded.
      neutral: "data-[state=checked]:border-border-strong data-[state=checked]:bg-surface-raised",
      info: "data-[state=checked]:border-info data-[state=checked]:bg-info-subtle",
      success: "data-[state=checked]:border-success data-[state=checked]:bg-success-subtle",
      warning: "data-[state=checked]:border-warning data-[state=checked]:bg-warning-subtle",
      danger: "data-[state=checked]:border-danger data-[state=checked]:bg-danger-subtle",
    },
  },
  defaultVariants: { tone: "primary" },
});

/* ---- The root -------------------------------------------------------- */

export const checkboxVariants = cva(
  [
    "group/checkbox relative inline-flex items-center transition-colors",
    "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
    "disabled:cursor-not-allowed disabled:opacity-50",
    // Read-only is not disabled: no fade, and the pointer stops promising a
    // click the handler will refuse. See `schema-forms`.
    "aria-readonly:cursor-default",
  ],
  {
    variants: {
      appearance: {
        // `box` adds nothing: the root *is* the square, and
        // `checkboxBoxRootVariants` carries its whole shape and colour.
        box: "",
        // The glyph is the caller's and a tight flex row must not squeeze it —
        // but `shrink-0` on the *root* said that about the label too, and a
        // label is exactly the part that should give. Measured at 375:
        // a 505px control refusing to shrink inside a 343px box, hanging 65px
        // off each side and taking the page's scrollbar with it. The floor
        // moved onto the two glyph spans, which are what the rule was ever
        // about; `min-w-0` is what lets the text below the root wrap.
        icon: "min-w-0 gap-1.5 rounded-control",
        // `text-start`, because a card's content is a paragraph and a button
        // centres its text by default — which reads as a mistake in English
        // and as a different mistake in Persian.
        card: [
          "w-full gap-3 rounded-panel border border-border p-3 text-start",
          // The hover is scoped to `unchecked` for the reason
          // `toggle-group.tsx` scopes its own to `off`: a selected card already
          // paints a tinted surface, and an unscoped hover would land on top of
          // it — leaving whether the tint or the hover wins to the order two
          // class strings happened to be concatenated in.
          "bg-surface data-[state=unchecked]:hover:bg-surface-raised",
        ],
      },
    },
    defaultVariants: { appearance: "box" },
  },
);

type CheckboxRootProps = Omit<
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>,
  "children"
>;

/**
 * Each appearance asks for exactly what it needs, and refuses what it cannot
 * draw.
 *
 * `icon` requires **both** glyphs rather than recolouring one. Outline-heart
 * versus red-heart differ only in hue, and a control whose entire on/off signal
 * is a hue is the thing `a11y-rtl` names. Two glyphs means two shapes — hollow
 * and filled — and the colour is then reinforcement rather than the message.
 */
export type CheckboxProps = CheckboxRootProps & {
  /** Which of the six semantic roles the control takes when it is on. */
  tone?: CheckboxTone;
} & (
    | { appearance?: "box"; icon?: never; checkedIcon?: never; children?: never }
    | {
        appearance: "icon";
        icon: React.ReactNode;
        checkedIcon: React.ReactNode;
        /** Optional text beside the glyph. It becomes the accessible name. */
        children?: React.ReactNode;
      }
    | { appearance: "card"; icon?: never; checkedIcon?: never; children: React.ReactNode }
  );

/**
 * A box that is on, off, or indeterminate — in one of three treatments.
 *
 * Supports `indeterminate` as a first-class checked value: the table's
 * select-all needs it, and a hand-rolled checkbox cannot express it at all.
 *
 * The content of an `icon` or `card` control **is** its accessible name, which
 * is why neither needs a `FormField` label to be announced — and why wrapping
 * one in a label anyway announces it twice. `box` has no content, so it takes
 * its name from `FormField` or from `aria-label`, as before.
 */
export const Checkbox = React.forwardRef<
  React.ComponentRef<typeof CheckboxPrimitive.Root>,
  CheckboxProps
>(function Checkbox(
  { className, appearance = "box", tone = "primary", icon, checkedIcon, children, ...props },
  ref,
) {
  const field = useFormField({ role: "checkbox" });

  /**
   * A 20px square is a 20px tap target, and `responsive` asks for 44.
   *
   * Grown only where a finger is doing the pointing: expanding it for a mouse
   * would overlap the next box in a dense row and turn a correct click into
   * the neighbour's. A `card` is excluded because its surface is already the
   * target — an expander there would reach outside the card and steal taps
   * from the card below it.
   */
  const coarse = useMediaQuery("(pointer: coarse)");
  const slop = appearance === "card" ? 0 : hitSlop(CHECKBOX_CONTROL_SIZE);

  return (
    <CheckboxPrimitive.Root
      ref={ref}
      {...field}
      {...props}
      className={cn(
        checkboxVariants({ appearance }),
        appearance === "box" && checkboxBoxRootVariants({ tone }),
        appearance === "card" && checkboxCardVariants({ tone }),
        className,
      )}
    >
      {appearance === "icon" ? (
        <>
          <span aria-hidden="true" className="shrink-0 group-data-[state=checked]/checkbox:hidden">
            {icon}
          </span>
          <span
            aria-hidden="true"
            className={cn(
              "hidden shrink-0 group-data-[state=checked]/checkbox:flex",
              checkboxAccentVariants({ tone }),
            )}
          >
            {checkedIcon}
          </span>
          {children == null ? null : (
            <span
              className={cn(
                "text-theme-sm text-foreground-muted font-medium transition-colors",
                checkboxLabelVariants({ tone }),
              )}
            >
              {children}
            </span>
          )}
        </>
      ) : null}

      {appearance === "card" ? <span className="min-w-0 flex-1">{children}</span> : null}

      {appearance === "box" ? <CheckboxIndicatorGlyphs /> : null}

      {appearance === "card" ? (
        <span className={cn(checkboxBoxVariants({ tone }), "ms-auto self-start")}>
          <CheckboxIndicatorGlyphs />
        </span>
      ) : null}

      {/* An invisible extension of the button's own hit area. It is inside the
          control, so a tap on it is a tap on the control — no handler, nothing
          to keep in step. Logical insets in a style object because these are
          pixels from a calculation and there is no utility scale for them;
          `toggle-group.tsx` positions its indicator the same way. */}
      {coarse && slop > 0 ? (
        <span
          aria-hidden="true"
          className="absolute"
          style={{ insetInline: -slop, insetBlock: -slop }}
        />
      ) : null}
    </CheckboxPrimitive.Root>
  );
});

/**
 * Both glyphs, and `data-state` picks.
 *
 * The version this replaces read `props.checked === "indeterminate"`, which is
 * only ever true for a **controlled** checkbox: an uncontrolled one opened at
 * indeterminate drew a tick while `data-state` said `indeterminate`. The state
 * Radix resolved is the only one worth asking.
 */
function CheckboxIndicatorGlyphs() {
  return (
    <CheckboxPrimitive.Indicator className="flex items-center justify-center">
      {/* Sized by class rather than by attribute, so the tick follows
          `--app-density` the way the box around it does. `w-3 h-2.5` is the
          12×10 these were written as, at density 1 — a tick that stayed 12px
          inside a box that shrank would grow, proportionally, into it. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 12 10"
        fill="none"
        className="h-2.5 w-3 group-data-[state=indeterminate]/checkbox:hidden"
      >
        <path
          d="M10 1.5L4.5 8L1.5 5"
          stroke="currentColor"
          strokeWidth="1.94"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 12 2"
        fill="none"
        className="hidden h-0.5 w-3 group-data-[state=indeterminate]/checkbox:block"
      >
        <path d="M1 1H11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </CheckboxPrimitive.Indicator>
  );
}
