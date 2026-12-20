"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { cva, type VariantProps } from "class-variance-authority";
import { useTranslations } from "next-intl";
import * as React from "react";

import { usePortalContainer } from "@/components/ui/portal-container";
import { useFormFieldLabelId } from "@/components/ui/form-field";
import { popoverLabelling } from "@/components/ui/popover-labelling";
import { scrollRegionWhen } from "@/components/ui/scroll-region";
import { LAYER_SURFACE } from "@/components/ui/layer-surface";
import { HeadingLevelProvider } from "@/components/ui/heading-level";
import { cn } from "@/lib/cn";

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverAnchor = PopoverPrimitive.Anchor;
export const PopoverClose = PopoverPrimitive.Close;

/**
 * What a section needs from the panel around it.
 *
 * The ids are minted by `PopoverContent` and handed down, rather than reported
 * upwards, so a header never has to know whether it is the first thing to
 * mount. What *is* reported upwards is only whether the elements exist, which
 * is the one fact the panel cannot see for itself and the one that decides
 * between an accessible name and a dangling reference.
 */
interface PopoverPanelContextValue {
  titleId: string;
  descriptionId: string;
  setHasTitle: (value: boolean) => void;
  setHasDescription: (value: boolean) => void;
}

const PopoverPanelContext = React.createContext<PopoverPanelContextValue | null>(null);

const popoverContentVariants = cva(
  [
    LAYER_SURFACE,
    /**
     * Capped against the room Radix measured between the trigger and the
     * viewport edge, the way `menu-parts.tsx` caps a menu and `combobox` caps
     * its list. `Popover` was the one popper surface here with no ceiling, and
     * without one a panel with a pinned header and footer simply runs off the
     * bottom of a short viewport — there is nothing for `PopoverBody` to
     * scroll inside.
     *
     * The width cap does the same job on the inline axis: `size` is a fixed
     * width because a popover that resizes as its content changes is a panel
     * that jumps, but on a narrow viewport the fixed width has to give.
     */
    "max-h-(--radix-popover-content-available-height)",
    "max-w-(--radix-popover-content-available-width)",
  ],
  {
    variants: {
      size: {
        sm: "w-64",
        md: "w-72",
        lg: "w-80",
      },
      /**
       * `padded` is what this component has always been and stays the default,
       * so no existing call site moves.
       *
       * `sections` exists because every one of the six sources this was ported
       * from opened with `p-0` and then re-invented the header padding, the
       * divider and the footer — which is the failure `menu-parts.tsx` already
       * records for menus: a surface that looks different depending on who
       * assembled it is a defect, not a variant. It owns its own overflow so
       * `PopoverMedia` clips to the corner radius and `PopoverBody` has
       * something to scroll inside.
       */
      layout: {
        padded: "p-4",
        sections: "flex flex-col overflow-hidden",
      },
    },
    defaultVariants: { size: "md", layout: "padded" },
  },
);

export interface PopoverContentProps
  extends
    React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>,
    VariantProps<typeof popoverContentVariants> {
  /**
   * The panel's name, for a panel with no `PopoverHeader` to take it from —
   * a picker's calendar, a list of columns. Rendered as a hidden
   * element the panel points at, rather than as `aria-label`, so the field
   * the panel was opened from can be named alongside it.
   */
  label?: string;
}

export const PopoverContent = React.forwardRef<
  React.ComponentRef<typeof PopoverPrimitive.Content>,
  PopoverContentProps
>(function PopoverContent(
  {
    className,
    align = "center",
    sideOffset = 8,
    // Radix defaults this to 0, which puts a panel flush against the viewport
    // edge. Every other popper surface in this repo — dropdown, context menu,
    // menubar, select, combobox — already defaults it to 8; this one was the
    // exception, and there was no reason for it.
    collisionPadding = 8,
    size,
    layout,
    label,
    children,
    ...props
  },
  ref,
) {
  const container = usePortalContainer();
  const generated = React.useId();
  const titleId = `${generated}-title`;
  const descriptionId = `${generated}-description`;
  const labelId = `${generated}-label`;
  const fieldLabelId = useFormFieldLabelId();

  const [hasTitle, setHasTitle] = React.useState(false);
  const [hasDescription, setHasDescription] = React.useState(false);

  const panel = React.useMemo<PopoverPanelContextValue>(
    () => ({ titleId, descriptionId, setHasTitle, setHasDescription }),
    [titleId, descriptionId],
  );

  /**
   * Radix gives the panel `role="dialog"`, so it is named or it is announced
   * as bare "dialog" — and a popover is exactly where a heading gets rendered
   * and never associated. `FormField` settled the shape of this: the wiring a
   * component cannot forget is the wiring it never writes.
   */
  const ariaLabel = props["aria-label"];
  const ariaLabelledBy = props["aria-labelledby"];
  const labelling = popoverLabelling({
    hasTitle,
    hasDescription,
    titleId,
    descriptionId,
    labelId: label ? labelId : undefined,
    fieldLabelId,
    ariaLabel,
    ariaLabelledBy,
    ariaDescribedBy: props["aria-describedby"],
  });

  /**
   * An unnamed panel says so, in development.
   *
   * Five surfaces shipped as bare "dialog" — the notification bell on every
   * admin route among them — and three more were found beside them that no
   * sweep had opened. The console is where rule 8 says to look, and a panel
   * that renders a header registers it before this runs, since a child's
   * effect runs first; so reading the DOM here sees the name the panel will
   * have, not the one it had on its first render.
   */
  const contentRef = React.useRef<HTMLDivElement | null>(null);
  const setRefs = React.useCallback(
    (node: HTMLDivElement | null) => {
      contentRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
  React.useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const node = contentRef.current;
    if (!node) return;
    const named = ariaLabel || ariaLabelledBy || label || node.querySelector(`[id="${titleId}"]`);
    if (!named) {
      console.error(
        'PopoverContent opened with no accessible name, so it is announced as bare "dialog". ' +
          "Give it a PopoverHeader title, a `label`, or aria-label / aria-labelledby.",
      );
    }
  }, [ariaLabel, ariaLabelledBy, label, titleId]);

  return (
    <PopoverPrimitive.Portal container={container}>
      <PopoverPrimitive.Content
        ref={setRefs}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        {...props}
        {...labelling}
        className={cn(popoverContentVariants({ size, layout }), className)}
      >
        {/* `hidden`, and still a name: a node an `aria-labelledby` points at
            contributes its text whether or not it is rendered. */}
        {label && (
          <span id={labelId} hidden>
            {label}
          </span>
        )}
        <PopoverPanelContext.Provider value={panel}>
          {/* The panel is appended to the end of the document, so its outline
              starts again: under its own `h2` when `PopoverHeader` draws one,
              at 2 when it does not — whatever the trigger sat under. */}
          <HeadingLevelProvider level={hasTitle ? 3 : 2}>{children}</HeadingLevelProvider>
        </PopoverPanelContext.Provider>
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
});

export interface PopoverHeaderProps extends Omit<React.ComponentPropsWithoutRef<"div">, "title"> {
  /** The panel's heading, and the source of its accessible name. */
  title: React.ReactNode;
  /** A sentence under the title, associated as the panel's description. */
  description?: React.ReactNode;
  /**
   * Renders a close button with this as its accessible name. Required when
   * present, because the control is icon-only.
   *
   * Optional overall: Escape and a click outside already close the panel, and
   * unlike a Sheet — where the affordance is the only visible way out for a
   * thumb — a popover is small, anchored, and dismissed by tapping the page it
   * is sitting on. A panel with its own scrolling content is where the button
   * earns its place.
   */
  closeLabel?: string;
  /** Controls pinned to the trailing edge of the header row. */
  children?: React.ReactNode;
}

/**
 * The panel's heading, and the only thing that gives it a name.
 *
 * Reporting presence through an effect rather than reading it off children:
 * the panel has to know whether `titleId` names a rendered element before it
 * can point at it, and inspecting `React.Children` would break the moment a
 * header arrived wrapped in anything.
 */
export function PopoverHeader({
  title,
  description,
  closeLabel,
  children,
  className,
  ...props
}: PopoverHeaderProps) {
  const panel = React.useContext(PopoverPanelContext);
  const setHasTitle = panel?.setHasTitle;
  const setHasDescription = panel?.setHasDescription;

  React.useEffect(() => {
    setHasTitle?.(true);
    return () => setHasTitle?.(false);
  }, [setHasTitle]);

  React.useEffect(() => {
    const present = description !== undefined && description !== null;
    setHasDescription?.(present);
    return () => setHasDescription?.(false);
  }, [setHasDescription, description]);

  return (
    <div className={cn("border-border-strong border-b px-4 py-3", className)} {...props}>
      <div className="flex items-start justify-between gap-2">
        <h2 id={panel?.titleId} className="text-theme-sm text-foreground min-w-0 font-semibold">
          {title}
        </h2>
        {(children || closeLabel) && (
          <div className="-me-1 -mt-1 flex shrink-0 items-center gap-1">
            {children}
            {closeLabel && (
              <PopoverClose
                aria-label={closeLabel}
                className="text-foreground-subtle hover:text-foreground hover:bg-surface-raised focus-visible:outline-ring rounded-control flex h-8 w-8 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 14 14" fill="none">
                  <path
                    d="M3.5 3.5l7 7M10.5 3.5l-7 7"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </PopoverClose>
            )}
          </div>
        )}
      </div>
      {description !== undefined && description !== null && (
        <p
          id={panel?.descriptionId}
          className="text-theme-xs text-foreground-subtle leading-prose mt-1"
        >
          {description}
        </p>
      )}
    </div>
  );
}

export interface PopoverBodyProps extends React.ComponentPropsWithoutRef<"div"> {
  /**
   * This region takes the leftover height and scrolls, so the header and
   * footer stay put.
   *
   * `min-h-0` is the half that is easy to leave out and impossible to see: a
   * flex child's minimum size is its content, so without it the body grows to
   * fit and pushes the footer past the panel's own ceiling instead of
   * scrolling.
   */
  scroll?: boolean;
}

/**
 * A scrolling region owes a keyboard a tab stop.
 *
 * A region that scrolls and cannot be focused is scrollable with a pointer and
 * not with a keyboard — WCAG 2.1.1, and what axe reports as
 * `scrollable-region-focusable`. `TableScroll` and `CodeBlock` have carried
 * this since they were written and it was written four more times for the
 * charts; it took opening the surfaces for the sweep to reach this one,
 * because a body only scrolls when the panel is open and nothing had ever
 * opened one.
 *
 * Conditional on `scroll`, because a body that fits takes no tab stop. The
 * caller's `tabIndex` still wins, since `props` are spread after it.
 */
/** The content region of a `sections` panel. */
export function PopoverBody({ scroll, className, ...props }: PopoverBodyProps) {
  const t = useTranslations("common");
  return (
    <div
      // A stop is a named region, so it says what it scrolls. "Content":
      // the panel around it already carries the specific name.
      {...scrollRegionWhen(Boolean(scroll), t("scroll-content"))}
      className={cn(
        "px-4 py-3",
        scroll && [
          "min-h-0 flex-1 overflow-y-auto",
          "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
        ],
        className,
      )}
      {...props}
    />
  );
}

/**
 * The actions row.
 *
 * `border-strong`, not `border`. `menu-parts.tsx` measured the plain border
 * token laid on `surface` in the dark theme at 1.08:1 — a divider inside a
 * surface takes the stronger step or it is not a line at all.
 */
export function PopoverFooter({ className, ...props }: React.ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn(
        "border-border-strong flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3",
        className,
      )}
      {...props}
    />
  );
}

/**
 * A full-bleed region at the block-start of a `sections` panel.
 *
 * It is the region only. The sources this came from painted a title and a
 * gradient scrim over the photo, and that is the one thing not ported: text on
 * an arbitrary image has no contrast anybody can check — the background is
 * whichever picture a fork supplies, and a checker measures the text against
 * the page instead. The title belongs in `PopoverHeader` underneath, on
 * `surface`, where it can be measured.
 *
 * The panel already clips at its own radius, so this needs no corner of its
 * own; what it does need is `shrink-0`, or a tall panel steals its height back
 * from the picture.
 */
export function PopoverMedia({ className, ...props }: React.ComponentPropsWithoutRef<"div">) {
  return <div className={cn("bg-surface-raised shrink-0 overflow-hidden", className)} {...props} />;
}
