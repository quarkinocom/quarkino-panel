"use client";

import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import * as React from "react";

import { itemSemantics, type ItemSize, type ItemVariant } from "@/components/ui/item-semantics";
import { cn } from "@/lib/cn";

export type { ItemSize, ItemVariant };

/**
 * Whether an `ItemGroup` is an ancestor.
 *
 * Context rather than a prop, because it is not a caller's decision to get
 * wrong: a row inside a list is an `<li>` and a row outside one is not, and a
 * prop for that is a prop somebody forgets on the fifth row.
 */
const ItemGroupContext = React.createContext(false);

/**
 * Whether the row is a control, so its parts know what they may be.
 *
 * An interactive row hands itself to a `<button>` or an `<a>` through
 * `asChild`, and a `<button>` takes phrasing content only. `ItemMedia`,
 * `ItemContent` and `ItemActions` were `<div>`s, so an interactive row drew
 * ninety-six block elements inside buttons in the catalogue alone. Each part
 * reads this and renders a `<span>` — with the same flex classes, so nothing
 * moves — when it is inside a control. A static row keeps its `<div>`s, which
 * can hold whatever a caller puts in them.
 */
const ItemControlContext = React.createContext(false);

/**
 * A part: a `<span>` inside a control, a `<div>` elsewhere, with the same props.
 *
 * Two literal branches rather than a tag held in a variable, which is the one
 * shape of this the React compiler's `static-components` rule accepts.
 */
const Part = React.forwardRef<HTMLElement, React.HTMLAttributes<HTMLElement>>(
  function Part(props, ref) {
    return React.useContext(ItemControlContext) ? (
      <span ref={ref as React.Ref<HTMLSpanElement>} {...props} />
    ) : (
      <div ref={ref as React.Ref<HTMLDivElement>} {...props} />
    );
  },
);

export interface ItemGroupProps extends React.ComponentPropsWithoutRef<"ul"> {
  /**
   * Rules between the rows instead of space between them.
   *
   * Pair it with `plain` or `muted` rows. An `outline` row already draws its
   * own border, and a rule between two of those is a doubled line.
   */
  separated?: boolean;
}

/**
 * A list of rows, and the thing that carries the list's name.
 *
 * **A real `<ul>`, with `role="list"` on it anyway.** The role looks redundant
 * and is not: Tailwind's preflight sets `list-style: none`, and Safari with
 * VoiceOver drops list semantics from an unstyled list — no count, no "list"
 * announcement, nothing to navigate by. This is the case where an ARIA role on
 * a native element earns its place, and it is why `Item` renders a real `<li>`
 * rather than a `<div role="listitem">` the way the source did.
 *
 * **The name goes here, not on the rows.** `ItemTitle` is deliberately not a
 * heading (see below), so a labelled list is what a screen-reader user gets
 * before the row count:
 *
 * ```tsx
 * <ItemGroup separated aria-label={t("members")}>
 *   {members.map((member) => (
 *     <Item key={member.id}>…</Item>
 *   ))}
 * </ItemGroup>
 * ```
 *
 * It draws no surface. A bordered box around a list is a `Card`, with the
 * group inside it — a group that drew its own would be a second, incompatible
 * card, which is what the source's `rounded-panel border p-2` was.
 */
export const ItemGroup = React.forwardRef<HTMLUListElement, ItemGroupProps>(function ItemGroup(
  { separated = false, className, ...props },
  ref,
) {
  return (
    <ItemGroupContext.Provider value={true}>
      <ul
        ref={ref}
        role="list"
        {...props}
        className={cn(
          "flex w-full min-w-0 flex-col",
          // The rule is a border on every row after the first, not a node
          // between them. A `<div>` or an `<hr>` there is one more thing inside
          // the list that is not a list item — the defect this component's
          // audit is mostly about — and it also makes the caller do
          // `index < items.length - 1` arithmetic that has nowhere correct to
          // live. `border-t` is physical and is meant to be: a block-start
          // border is the block start in both directions, and `a11y-rtl`'s rule
          // is that an *inline* side mirrors.
          separated ? "[&>li+li]:border-border [&>li+li]:border-t" : "gap-2",
          className,
        )}
      />
    </ItemGroupContext.Provider>
  );
});

/**
 * The row.
 *
 * `interactive` is `false` by default and adds only the affordance — the same
 * bargain `Card` struck, and for the same reason: a surface cannot be a
 * control. Every clickable row in the sources was a `<div>` with an `onClick`,
 * which a keyboard cannot reach and a screen reader does not announce.
 */
export const itemVariants = cva(
  // `items-center`, following the four rows already hand-rolled in this
  // directory. It is right for a row of one or two lines, which is what a row
  // is; a description long enough to be a paragraph is a `Card`, and the
  // entry's `whenNotToUse` says so.
  "relative flex w-full min-w-0 items-center rounded-control text-start",
  {
    variants: {
      variant: {
        plain: "",
        outline: "border-border bg-surface border",
        muted: "bg-surface-sunken",
      },
      size: {
        sm: "gap-2 px-2 py-1.5",
        md: "gap-3 px-3 py-2.5",
      },
      interactive: {
        // `min-h-11` only where a finger is doing the pointing, the same
        // floor and the same condition `Button` carries on its base. A
        // row is usually taller than 44px already; this is for the one that is
        // not, and it stays here because a row is not a `Button` and cannot
        // inherit it — `interactive` hands the whole row over with `asChild`,
        // to whatever element the caller supplies.
        true: "focus-visible:outline-ring transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-(--tap-target)",
        false: "",
      },
    },
    compoundVariants: [
      // The hover ground depends on what the row already sits on: an outlined
      // row has a border to strengthen, and a row with no ground of its own
      // has to grow one or the affordance is invisible.
      { interactive: true, variant: "plain", class: "hover:bg-surface-raised" },
      { interactive: true, variant: "muted", class: "hover:bg-surface-raised" },
      { interactive: true, variant: "outline", class: "hover:border-border-strong" },
    ],
    defaultVariants: { variant: "plain", size: "md", interactive: false },
  },
);

/**
 * `React.HTMLAttributes<HTMLElement>` rather than a `<div>`'s props, because
 * the element is not fixed: a row in a group is an `<li>` and a row on its own
 * is a `<div>`. Naming either one would hand a caller handler types for an
 * element their row is not.
 */
export interface ItemProps extends React.HTMLAttributes<HTMLElement> {
  /** Which ground it sits on. `plain` draws none. */
  variant?: ItemVariant;
  /** Row density. */
  size?: ItemSize;
  /**
   * The whole row is one target.
   *
   * Pair it with `asChild` and supply the real element. On its own it adds the
   * hover and focus affordance and nothing else.
   */
  interactive?: boolean;
  /** Only meaningful with `interactive`. The child still needs its own `disabled`. */
  disabled?: boolean;
  /** Render the child instead, merging these props onto it. */
  asChild?: boolean;
}

/**
 * One row of a list: something leading it, something identifying it, and
 * something to do about it.
 *
 * ```tsx
 * <Item interactive asChild>
 *   <Link href={href}>
 *     <ItemMedia>
 *       <Avatar name={person.name} src={person.avatar} size="small" />
 *     </ItemMedia>
 *     <ItemContent>
 *       <ItemTitle>{person.name}</ItemTitle>
 *       <ItemDescription>{person.email}</ItemDescription>
 *     </ItemContent>
 *   </Link>
 * </Item>
 * ```
 *
 * **Nothing else interactive may go inside that.** A link inside a link is
 * invalid and the inner one is unreachable — the same rule `Card` records, and
 * the trap the source walks up to: its rows carry a `DropdownMenu` at the end,
 * which is fine only for as long as nobody makes the row itself clickable. A
 * row with its own actions is a static row whose **title** carries the link.
 *
 * Which elements it renders is `item-semantics.ts`; the short version is that
 * a row in a group is an `<li>`, a row on its own is a `<div>`, and `asChild`
 * composes with that instead of replacing it.
 */
export const Item = React.forwardRef<HTMLElement, ItemProps>(function Item(
  {
    variant = "plain",
    size = "md",
    interactive = false,
    disabled = false,
    asChild = false,
    className,
    ...props
  },
  ref,
) {
  const inGroup = React.useContext(ItemGroupContext);
  const semantics = itemSemantics({ inGroup, asChild, interactive, disabled });

  const Component = semantics.element === "slot" ? Slot : semantics.element;

  const row = (
    <Component
      // The ref is the row's own element whichever of the three it is. The cast
      // is the same one `Slot` forces on every component in this directory that
      // can render more than one tag.
      ref={ref as React.Ref<never>}
      aria-disabled={semantics.ariaDisabled}
      data-disabled={semantics.ariaDisabled ? "" : undefined}
      {...props}
      className={cn(
        itemVariants({ variant, size, interactive }),
        interactive && disabled && "pointer-events-none opacity-60",
        className,
      )}
    />
  );

  const tree = <ItemControlContext.Provider value={interactive}>{row}</ItemControlContext.Provider>;

  // `asChild` inside a group: the list keeps its item and the item holds the
  // control. Handing the `<li>` itself to `Slot` would put the caller's `<a>`
  // straight under the `<ul>`.
  return semantics.wrapper === "li" ? <li>{tree}</li> : tree;
});

export interface ItemMediaProps extends React.ComponentPropsWithoutRef<"div"> {
  /**
   * Whether the slot draws the box, or whatever is in it does.
   *
   * `icon` draws the bordered square a bare glyph needs to stop reading as a
   * stray mark. `default` draws nothing, which is right for everything that
   * already knows its own shape — an `Avatar`, an `AspectRatio`, a `Checkbox`,
   * a status dot.
   *
   * shadcn's third value, `image`, is deliberately not here. It would have
   * been byte-for-byte `default` — a picture in this repo arrives inside a
   * component that carries its own size — and a declared value that renders
   * what another value renders is how `Combobox` came to document a mode it
   * never had.
   */
  variant?: "default" | "icon";
}

/**
 * What leads the row — an avatar, a thumbnail, a glyph, a checkbox.
 *
 * `shrink-0` and nothing else about its size, because everything that goes in
 * one already carries its own: `Avatar` has six sizes and `AspectRatio` exists
 * so a picture takes up space before it arrives. A media slot that imposed a
 * height would be the `h-40` `Card` already refused.
 *
 * **Say so when it repeats the title** — `Avatar decorative`, or `aria-hidden`
 * on a media that has nothing else to say. An `Avatar` takes a
 * required `name` and uses it as the image's alternative text, which is right
 * on its own and is a duplicate here — the name is already the row's title
 * directly beside it. On a static row that is one extra announcement; on an
 * interactive one it is worse, because every string inside the control is
 * concatenated into its accessible name and the row announces as *"Lindsey
 * Curtis Lindsey Curtis Agency Website"*. That was measured on this
 * component's own catalogue cell rather than reasoned about, and it is the
 * reason the rule is written here instead of left to a reviewer.
 */
export const ItemMedia = React.forwardRef<HTMLElement, ItemMediaProps>(function ItemMedia(
  { variant = "default", className, ...props },
  ref,
) {
  return (
    <Part
      ref={ref}
      {...props}
      className={cn(
        "flex shrink-0 items-center justify-center",
        variant === "icon" && "border-border text-foreground-muted rounded-control size-9 border",
        className,
      )}
    />
  );
});

/**
 * The column that identifies the record, and the one that grows.
 *
 * `min-w-0` is the load-bearing class. A flex item's automatic minimum size is
 * its content, so without it a long unbroken value pushes the actions off the
 * row and takes the page's horizontal scroll with it — which `responsive`
 * names as the cause of every sideways scroll in this repo, and which the
 * catalogue now has a gate for.
 */
export const ItemContent = React.forwardRef<HTMLElement, React.ComponentPropsWithoutRef<"div">>(
  function ItemContent({ className, ...props }, ref) {
    return <Part ref={ref} {...props} className={cn("flex min-w-0 flex-1 flex-col", className)} />;
  },
);

/**
 * What the row is about.
 *
 * **Not a heading, which is the opposite of `CardTitle`.** A page of cards is
 * navigated by heading and a card's title is a real `h2`–`h6`. Two hundred
 * rows navigated by heading is two hundred entries in the rotor and a document
 * outline that is mostly data — so the name belongs to the `ItemGroup`, which
 * takes `aria-label`, and a row's title is a `<span>`.
 *
 * **It wraps rather than truncating**, and `breadcrumb.tsx` is why: `truncate`
 * "looked right until the matrix was photographed", because it only bites once
 * a flex child is squeezed. A row's title is the record's identity, and a
 * record you cannot identify is a row with no purpose. `break-words` is what
 * stops a path or an identifier with no break opportunity escaping instead.
 *
 * As wide as its words (`self-start`) and not as the row: `start` inside a Latin
 * name is the left, so in a Persian row a stretched one began mid-row. Capped at
 * the row, or a hash with nowhere to break would be as wide as itself.
 *
 * `dir="auto"` for the reason `AuditTimeline`, `TreeView` and `ReferencePicker`
 * already carry it: this is a value from a server, and a Persian panel lists
 * English records constantly. It sits before the spread, so a caller who knows
 * better wins.
 */
export const ItemTitle = React.forwardRef<HTMLSpanElement, React.ComponentPropsWithoutRef<"span">>(
  function ItemTitle({ className, ...props }, ref) {
    return (
      <span
        ref={ref}
        dir="auto"
        {...props}
        className={cn(
          "text-theme-sm text-foreground max-w-full self-start font-medium break-words",
          className,
        )}
      />
    );
  },
);

/** The secondary line. Never the only place a fact appears. */
export const ItemDescription = React.forwardRef<
  HTMLSpanElement,
  React.ComponentPropsWithoutRef<"span">
>(function ItemDescription({ className, ...props }, ref) {
  return (
    <span
      ref={ref}
      dir="auto"
      {...props}
      className={cn(
        "text-theme-xs text-foreground-muted max-w-full self-start break-words",
        className,
      )}
    />
  );
});

/**
 * What can be done about this row.
 *
 * `shrink-0` so a long title cannot squeeze a button into an ellipse, and
 * `ms-auto` rather than `justify-between` on the row: the content already takes
 * `flex-1`, and pushing from the end keeps the actions in place on a row that
 * has no content column at all.
 *
 * Put real controls in it. A `title` attribute on a bare button is not a name,
 * and on a touch screen it is nothing at all.
 */
export const ItemActions = React.forwardRef<HTMLElement, React.ComponentPropsWithoutRef<"div">>(
  function ItemActions({ className, ...props }, ref) {
    return (
      <Part
        ref={ref}
        {...props}
        className={cn("ms-auto flex shrink-0 items-center gap-1", className)}
      />
    );
  },
);
