"use client";

import * as SelectPrimitive from "@radix-ui/react-select";
import { cva } from "class-variance-authority";
import * as React from "react";

import { usePortalContainer } from "@/components/ui/portal-container";
import {
  FIELD_BOX,
  FIELD_EDGE_INVALID,
  FIELD_EDGE_REST,
  useFormField,
} from "@/components/ui/form-field";
import type { StatusTone } from "@/components/ui/status-chip";
import { LAYER_SURFACE } from "@/components/ui/layer-surface";
import { menuIndicatorClass, menuLabelClass } from "@/components/ui/menu-parts";
import { cn } from "@/lib/cn";
import { useNonce } from "@/lib/security/nonce";

/**
 * A themeable select for the cases the native one cannot serve.
 *
 * `NativeSelect` remains the default and this does not replace it — read the
 * comment on that file before reaching for this one. A native `<select>` brings
 * semantics, typeahead and the platform picker on a phone for free, and none of
 * that is worth trading for styling alone.
 *
 * This exists for the one thing the native control genuinely cannot do: draw
 * its own option list. The OS paints a native popup, so a theme cannot reach
 * inside it, and an option cannot carry anything but text. When an option needs
 * a swatch, an icon, a second line, or has to match a dark panel, that is this
 * component. When it is a list of words, it is not.
 *
 * Still a select, not a combobox: the value comes from a fixed list and there
 * is no text entry. Searching or loading options from a server is `Combobox`.
 */
export const Select = SelectPrimitive.Root;
export const SelectGroup = SelectPrimitive.Group;

/**
 * The selected option, drawn inside the trigger.
 *
 * Radix portals the selected item's own content in here, so whatever an option
 * carries the trigger carries too. Two things follow from that and neither is
 * obvious:
 *
 * **The layout is not on this element, and cannot be.** Radix's `SelectValue`
 * destructures `className` and `style` off its props and never passes them on —
 * a class set here is silently dropped, which is exactly how it looked when the
 * first attempt at this fix appeared to change nothing. So the trigger styles
 * its own value span through a child selector instead.
 *
 * **The placeholder is wrapped rather than passed through.** The value span is
 * a flex container, and a bare string in one is an anonymous item — which
 * cannot take `text-overflow`, so a long placeholder clipped mid-word with no
 * ellipsis. An element can take it; a text node cannot.
 */
export const SelectValue = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Value>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Value>
>(function SelectValue({ placeholder, ...props }, ref) {
  return (
    <SelectPrimitive.Value
      ref={ref}
      placeholder={
        placeholder == null ? placeholder : <span className="truncate">{placeholder}</span>
      }
      {...props}
    />
  );
});

export const SelectTrigger = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger> & { invalid?: boolean }
>(function SelectTrigger({ className, invalid, children, ...props }, ref) {
  // The role Radix hard-codes on this trigger, declared so the association is
  // deliberate rather than lucky: `combobox` takes `aria-required`, so
  // the attribute this control was getting from the hook's no-role default was
  // legal — but only because Radix's choice of role happened to allow it.
  // `combobox` is in both of the hook's lists, so `required` announces exactly
  // as before. One thing changes on purpose rather than silently: a read-only
  // Select now carries `aria-readonly` on the trigger instead of the described
  // note — the channel the role defines for exactly that state. No shipped
  // path renders one; `SelectField` renders a read-only SELECT as a read-only
  // `Input`, because this popup would still open and still commit.
  const field = useFormField({ role: "combobox" });
  const isInvalid = invalid ?? Boolean(field["aria-invalid"]);
  return (
    <SelectPrimitive.Trigger
      ref={ref}
      {...field}
      {...props}
      className={cn(
        FIELD_BOX,
        // Its own: a row rather than a box with text in it, because the value,
        // the adornment and the chevron have to be laid out.
        "text-foreground flex h-11 items-center justify-between gap-2 text-start",
        // The value span, styled from here because Radix drops a class set on
        // it. `min-w-0` is the load-bearing one: a flex item's automatic
        // minimum size is its own content, so without it `truncate` has nothing
        // to truncate against and a long value simply pushes the box open.
        // Measured before this line existed, at a 180px trigger: the value
        // wrapped to 80px inside a 44px control and spilled 18px out of each
        // end of it.
        "[&>span]:flex [&>span]:min-w-0 [&>span]:flex-1 [&>span]:items-center",
        "[&>span]:gap-2 [&>span]:overflow-hidden",
        // A trigger has no placeholder attribute, so the subtle colour comes
        // from Radix's own state rather than from `placeholder:`.
        "data-[placeholder]:text-foreground-subtle",
        isInvalid ? FIELD_EDGE_INVALID : FIELD_EDGE_REST,
        className,
      )}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <svg
          aria-hidden="true"
          className="text-foreground-subtle h-4 w-4 shrink-0"
          viewBox="0 0 20 20"
          fill="none"
        >
          <path
            d="M4.79 7.4L10 12.6l5.21-5.2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
});

/**
 * The scroll buttons Radix renders when the list is taller than the viewport.
 * Without them a long list can only be scrolled by wheel or trackpad, which
 * leaves a keyboard-and-touch user unable to reach the bottom of it.
 */
const scrollButtonClass =
  "flex h-6 cursor-default items-center justify-center text-foreground-subtle";

export const SelectContent = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(function SelectContent(
  { className, position = "popper", sideOffset = 8, collisionPadding = 8, children, ...props },
  ref,
) {
  const container = usePortalContainer();
  const nonce = useNonce();
  return (
    <SelectPrimitive.Portal container={container}>
      <SelectPrimitive.Content
        ref={ref}
        position={position}
        sideOffset={position === "popper" ? sideOffset : undefined}
        collisionPadding={collisionPadding}
        {...props}
        className={cn(
          LAYER_SURFACE,
          // Its own: a menu's padding, and `overflow-hidden` because the scroll
          // buttons below sit inside the rounded corners.
          "overflow-hidden p-1.5",
          // Match the trigger's width so the list does not jump narrower or
          // wider than the control it belongs to.
          "max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width)",
          /*
           * And a ceiling in the other axis, which the menus got and this
           * list never got.
           *
           * The floor above is the trigger, so a *narrow* control cannot make a
           * narrow list — but nothing stopped a long option making a list wider
           * than the screen. That was measured on a menu of authored commands:
           * one worded as a sentence gave a 440px surface on a 375px viewport
           * in English and fitted in Persian, which is why it had to be looked
           * for in both. An option list is worse placed to be sure of itself,
           * because in a fork the options are data from a server rather than
           * words somebody here wrote.
           *
           * `--radix-select-content-available-width` rather than the popper
           * variable: Select publishes its own, and the popper one is not set
           * on this component at all — a class naming it would emit no CSS and
           * look exactly like a fix.
           */
          "max-w-(--radix-select-content-available-width)",
          className,
        )}
      >
        <SelectPrimitive.ScrollUpButton className={scrollButtonClass}>
          <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 20 20" fill="none">
            <path
              d="M15.21 12.6L10 7.4l-5.21 5.2"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </SelectPrimitive.ScrollUpButton>
        {/* Radix writes a `<style>` here to hide the native scrollbar; the
            content security policy wants the response's nonce on it. */}
        <SelectPrimitive.Viewport nonce={nonce} className="p-0">
          {children}
        </SelectPrimitive.Viewport>
        <SelectPrimitive.ScrollDownButton className={scrollButtonClass}>
          <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 20 20" fill="none">
            <path
              d="M4.79 7.4L10 12.6l5.21-5.2"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </SelectPrimitive.ScrollDownButton>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
});

export const SelectLabel = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Label>
>(function SelectLabel({ className, ...props }, ref) {
  return (
    <SelectPrimitive.Label
      ref={ref}
      {...props}
      // The same words in the same place as a menu's group heading, and it was
      // the same string written twice until recently. Byte-identical then, which is
      // the tell that it was meant to be one declaration rather than two that
      // happened to agree.
      className={cn(menuLabelClass, className)}
    />
  );
});

export interface SelectItemProps extends React.ComponentPropsWithoutRef<
  typeof SelectPrimitive.Item
> {
  /**
   * Something other than text at the start of the option — a tone dot, an
   * icon, an avatar.
   *
   * A prop rather than "put a node in the children", and both halves of the
   * reason are things a caller gets wrong by hand:
   *
   * **It has to be inside `ItemText`.** Radix portals an item's text content
   * into the trigger when that item is selected, so an adornment placed there
   * appears in the closed control for free. Every source this was ported from
   * instead kept a second copy of the icon in the trigger and a `find()` to
   * choose it — duplicating something the library already does, and getting to
   * disagree with it.
   *
   * **And it has to be hidden from the name.** `ItemText` is what the option's
   * `aria-labelledby` points at, so an avatar with an `alt` beside the label
   * makes the option announce "Ada Lovelace Ada Lovelace" — which is exactly
   * what the avatar source shipped. Hiding it here means a caller cannot
   * forget, the argument `FormField` already makes about wiring.
   *
   * It is decoration, never the message. The dot is invisible to a screen
   * reader by construction and to a colour-blind reader by hue, so the
   * option's own words carry the meaning or nothing does.
   */
  adornment?: React.ReactNode;
}

export const SelectItem = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Item>,
  SelectItemProps
>(function SelectItem({ className, children, adornment, ...props }, ref) {
  return (
    <SelectPrimitive.Item
      ref={ref}
      {...props}
      className={cn(
        "rounded-control relative flex w-full items-center gap-2 py-2 ps-9 pe-3 text-start select-none",
        // `responsive`'s 44px floor under a finger, which every other option
        // row here has and this one did not. `pointer-coarse:` rather
        // than an unconditional `min-h-11`, on the coarse-pointer floor's terms: `CommandPalette`
        // and `Combobox` are 44px on a desktop deliberately, and a Select is a
        // menu — making it taller for a mouse that never needed the help is a
        // regression dressed as a fix.
        //
        // Nothing in this repository could see the absence: the visual suite
        // has no coarse pointer at all, so no gate has ever rendered this row
        // under a finger.
        "pointer-coarse:min-h-(--tap-target)",
        "text-theme-sm text-foreground-muted font-medium transition-colors outline-none",
        // The unstyled span `ItemText` renders, reached from here for the same
        // reason. Selected by its `id` because that is the one thing Radix
        // guarantees about it — the option's `aria-labelledby` has to point
        // somewhere — while the indicator, the item's other span child, has
        // none. Without `min-w-0` it is a flex item sized to its own content,
        // so a long label widens the row instead of truncating inside it.
        "[&>span[id]]:min-w-0",
        // Radix sets data-highlighted for pointer and keyboard alike; hover:
        // alone leaves the list looking inert to anyone using arrow keys.
        "data-[highlighted]:bg-surface-raised data-[highlighted]:text-foreground",
        "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        className,
      )}
    >
      {/* The gutter `ps-9` above reserves, from the declaration that reserves
          it for a checkbox or radio item in a menu — the same 3.5 glyph pinned
          at the same inline start. */}
      <SelectPrimitive.ItemIndicator className={menuIndicatorClass}>
        <svg aria-hidden="true" className="h-3.5 w-3.5" viewBox="0 0 14 12" fill="none">
          <path
            d="M12 1.5L5 10L2 6.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </SelectPrimitive.ItemIndicator>
      {/* The layout goes *inside* `ItemText`, not on it. Radix drops a class
          set on that component exactly as it does on `SelectValue`, so the
          span it renders arrives unstyled — which is how the adornment and the
          label ended up touching, with no gap and no shared baseline, while
          every gate passed. Inside is also where it has to be for the other
          reason: Radix portals these children into the trigger, so this one
          wrapper lays out the option in the list and in the closed control at
          once, and the two cannot drift. */}
      <SelectPrimitive.ItemText>
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {adornment == null ? null : (
            <span aria-hidden="true" className="flex shrink-0 items-center">
              {adornment}
            </span>
          )}
          <span className="truncate">{children}</span>
        </span>
      </SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
});

/**
 * The tone dot, as the classes rather than as a component, so a caller drawing
 * its own marker can reuse the mapping instead of re-deriving it.
 *
 * The tones are `StatusChip`'s, deliberately and not coincidentally: a status
 * shown in a select and the same status shown in a table are one fact, and two
 * palettes for it is how they drift. Reusing the type also means a seventh tone
 * cannot be added over there without `Record<StatusTone, string>` failing
 * typecheck here.
 *
 * The base tokens rather than `-strong`: `StatusChip` needs the stronger step
 * because its word is 12px text sitting on its own tint and has to clear 4.5:1.
 * A dot is not text, it sits on the surface, and it is redundant with the label
 * beside it — so it is decoration, and the contrast bar it has to clear is the
 * one for a thing carrying no information on its own.
 */
export const selectDotVariants = cva("size-2 shrink-0 rounded-full", {
  variants: {
    tone: {
      neutral: "bg-foreground-subtle",
      info: "bg-info",
      progress: "bg-primary",
      success: "bg-success",
      warning: "bg-warning",
      danger: "bg-danger",
    } satisfies Record<StatusTone, string>,
  },
});

/**
 * A tone marker for an option, for the case the ported sources all reached for
 * and all painted with a palette step — `text-amber-300 fill-amber-300`.
 *
 * Shipped rather than left to the caller for that reason: the first consumer to
 * hand-roll one writes a colour, and a colour does not re-brand.
 */
export function SelectDot({
  tone,
  className,
  ...props
}: React.ComponentPropsWithoutRef<"span"> & { tone: StatusTone }) {
  return (
    <span aria-hidden="true" {...props} className={cn(selectDotVariants({ tone }), className)} />
  );
}

export const SelectSeparator = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Separator>
>(function SelectSeparator({ className, ...props }, ref) {
  return (
    <SelectPrimitive.Separator
      ref={ref}
      {...props}
      className={cn("bg-border-strong -mx-1.5 my-1.5 h-px", className)}
    />
  );
});
