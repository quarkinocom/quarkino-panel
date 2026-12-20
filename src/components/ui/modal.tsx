"use client";
import { useTranslations } from "next-intl";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cva, type VariantProps } from "class-variance-authority";
import React from "react";

import { usePortalContainer } from "@/components/ui/portal-container";
import { ICON_HALO } from "@/components/ui/icon-halo";
import { modalHeaderInset } from "@/components/ui/modal-header-inset";
import { HeadingLevelProvider } from "@/components/ui/heading-level";
import { scrollRegion, scrollRegionWhen } from "@/components/ui/scroll-region";
import { cn } from "@/lib/cn";

/**
 * What a section needs from the dialog around it.
 *
 * Reported through context rather than inferred from `React.Children`, which
 * would break the moment a section arrived wrapped in anything. Only two facts
 * travel, and both are things a header cannot see for itself: whether a close
 * button is floating over the corner it is about to draw a title in, and
 * whether a `ModalMedia` above has already taken that button.
 */
interface ModalPanelContextValue {
  hasCloseButton: boolean;
  hasMedia: boolean;
  setHasMedia: (value: boolean) => void;
  setHasTitle: (value: boolean) => void;
}

const ModalPanelContext = React.createContext<ModalPanelContextValue | null>(null);

const modalContentVariants = cva("relative flex max-h-full w-full flex-col bg-surface", {
  variants: {
    /**
     * `bare` is what this component has always been — one box with no padding
     * of its own — and stays the default, so no existing call site moves.
     *
     * `sections` exists because all eight sources this was ported from opened
     * with a `p-0` dialog and then re-invented the header, the body and the
     * footer, each slightly differently. That is the failure `menu-parts.tsx`
     * already records for menus and `popover.tsx` records for panels: a
     * surface that looks different depending on who assembled it is a defect,
     * not a variant. It owns its own overflow so `ModalMedia` clips to the
     * corner radius and `ModalBody` has something to scroll inside.
     */
    layout: {
      bare: "rounded-surface",
      sections: "overflow-hidden rounded-surface",
    },
    /**
     * A ceiling, never a width: the dialog is `w-full` under it, so a narrow
     * viewport shrinks it rather than pushing the page sideways.
     *
     * `md` is the `max-w-lg` every call site here already passes, so this
     * default changes nothing that exists. It is a default at all because the
     * alternative — no cap — is a dialog that spans a 2560px monitor, and no
     * caller has ever wanted that.
     */
    size: {
      sm: "max-w-sm",
      md: "max-w-lg",
      lg: "max-w-2xl",
      xl: "max-w-3xl",
    },
  },
  defaultVariants: { layout: "bare", size: "md" },
});

interface ModalProps extends VariantProps<typeof modalContentVariants> {
  isOpen: boolean;
  onClose: () => void;
  className?: string;
  children: React.ReactNode;
  /** Hide the built-in close button when the content provides its own. */
  showCloseButton?: boolean;
  isFullscreen?: boolean;
  /**
   * Accessible name for a dialog that renders no heading of its own.
   *
   * Prefer `ModalHeader`, or a `ModalTitle` around the heading already on
   * screen: a name a screen reader announces and a name a person can see
   * should be the same words, and two strings drift. This is dropped when a
   * `ModalHeader` is present, because accessible-name computation gives
   * `aria-labelledby` precedence and a label that is never read is a string
   * somebody keeps translating for nothing.
   */
  ariaLabel?: string;
  /**
   * `false` refuses Escape and a click outside, and draws no close button:
   * the dialog ends only through a control inside it. For the rare dialog
   * whose dismissal loses something for good — a secret shown once —
   * and for nothing else, because a dialog that will not let go is a trap
   * everywhere a person could simply come back.
   */
  dismissible?: boolean;
}

/**
 * Built on Radix Dialog, which supplies what the hand-rolled version did not:
 * a portal (so no ancestor stacking context can trap it), a focus trap, focus
 * return to the trigger, `role="dialog"` with `aria-modal`, and an Escape
 * handler scoped to the topmost layer rather than a document-level listener
 * that closed every open dialog at once.
 *
 * It is capped against the viewport and scrolls inside itself. A dialog that
 * is merely centred in a scrollable box loses its own top the moment it is
 * taller than the screen, which is the trap the wrapper's comment records.
 */
export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  children,
  className,
  showCloseButton = true,
  isFullscreen = false,
  layout,
  size,
  ariaLabel,
  dismissible = true,
}) => {
  const t = useTranslations("ui.modal");
  const tCommon = useTranslations("common");

  // Consumers open this from `useModal()` and a plain button rather than a
  // `Dialog.Trigger`, so Radix has no trigger to hand focus back to. Remember
  // what was focused when the dialog opened and restore it on close, which is
  // what a Trigger would have done.
  const portalContainer = usePortalContainer();
  const openerRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (isOpen) openerRef.current = document.activeElement as HTMLElement | null;
  }, [isOpen]);

  const sections = layout === "sections";
  const closeButton = showCloseButton && dismissible;
  const [hasMedia, setHasMedia] = React.useState(false);
  const [hasTitle, setHasTitle] = React.useState(false);
  const panel = React.useMemo<ModalPanelContextValue>(
    () => ({ hasCloseButton: closeButton, hasMedia, setHasMedia, setHasTitle }),
    [closeButton, hasMedia],
  );

  /**
   * `max-h-full` is the fix for a dialog that could put its own top out of
   * reach.
   *
   * The wrapper below is `fixed inset-0` and centres on both axes, so a
   * percentage height resolves against the viewport minus the wrapper's own
   * padding. Capping the dialog there means it never overflows the wrapper,
   * which is what makes the centring safe — see the wrapper's comment.
   *
   * `flex flex-col` exists so the region holding `children` can shrink and
   * scroll while the close button, which is absolutely positioned and
   * therefore out of flow, stays pinned to the corner rather than scrolling
   * away with the content.
   */
  const contentClasses = isFullscreen
    ? "flex h-full w-full flex-col"
    : modalContentVariants({ layout, size });

  return (
    <DialogPrimitive.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPrimitive.Portal container={portalContainer}>
        {/*
          The sidebar carries z-chrome, so the overlay needs the stacking level the old
          implementation inherited from its z-modal wrapper. Without it the sidebar
          paints above the backdrop and is not dimmed. A token is meant to replace this.
        */}
        {!isFullscreen && (
          <DialogPrimitive.Overlay className="z-modal bg-overlay backdrop-blur-scrim data-[state=open]:animate-dialog-fade-in data-[state=closed]:animate-dialog-fade-out fixed inset-0 h-full w-full" />
        )}
        {/*
          Positioning wrapper: Radix owns behaviour, this owns layout.

          It used to be `overflow-y-auto`, and that was the flex centring trap:
          the scrollable overflow region of a flex container does not include
          what overflows past the *start* edge, so a dialog taller than the
          viewport had its top cut off and unreachable — by scrolling, by
          keyboard, by anything. Measured at 1280x720 with a 1468px dialog, the
          top sat 374px above the viewport at `scrollTop: 0`, and scrolling
          only moved it further away.

          Nothing overflows here now: the dialog is capped at `max-h-full` and
          scrolls inside itself, which is also what lets a `sections` header and
          footer stay put. The padding keeps a dialog off the viewport edges on
          a narrow screen, where `w-full` used to put its rounded corners
          against them; `ConfirmDialog`'s wrapper already had it.
        */}
        {/*
          `data-state` is set here by hand, and it is load-bearing rather than
          decorative. `DialogPortal` wraps *each* of its children in its own
          `Presence`, and the child here is this positioning div — so with no
          animation on it, `Presence` unmounts the whole subtree the instant
          `isOpen` goes false and the content's exit animation never runs. Nobody
          noticed before because nothing animated. Giving this element the scrim
          fade makes `Presence` wait for `animationend`, and the panel's own
          exit runs inside that window.
        */}
        <div
          data-state={isOpen ? "open" : "closed"}
          className={cn(
            "z-modal modal fixed inset-0 flex items-center justify-center",
            "data-[state=open]:animate-dialog-fade-in data-[state=closed]:animate-dialog-fade-out",
            !isFullscreen && "p-4",
          )}
        >
          <DialogPrimitive.Content
            /*
              Radix emits `aria-labelledby` itself, but only once a `ModalTitle`
              is actually rendered — so this is the one case it cannot decide:
              a caller who passes both. Accessible-name computation gives
              `aria-labelledby` precedence, so returning both would leave a
              string that is written, translated and maintained and never once
              read aloud. Dropping it makes the conflict show up as a missing
              attribute rather than as a label nobody can explain.
            */
            aria-label={hasTitle ? undefined : ariaLabel}
            onEscapeKeyDown={dismissible ? undefined : (event) => event.preventDefault()}
            onInteractOutside={dismissible ? undefined : (event) => event.preventDefault()}
            className={cn(
              contentClasses,
              "data-[state=open]:animate-dialog-panel-in data-[state=closed]:animate-dialog-panel-out",
              className,
            )}
            onCloseAutoFocus={(event) => {
              const opener = openerRef.current;
              if (opener?.isConnected) {
                event.preventDefault();
                opener.focus();
              }
            }}
          >
            {closeButton && (
              <DialogPrimitive.Close
                aria-label={t("close")}
                /*
                  The focus ring is the design system's, not the browser's.
                  This was the one close button in the repo carrying no
                  `focus-visible:outline-*` at all — `Sheet` and `Popover` both
                  do — so keyboard focus drew Chrome's own `outline: auto 1px
                  rgb(229,151,0)`: an orange hairline, in a panel whose ring
                  token is `#465fff`, on the control a keyboard user reaches
                  first. It would not have re-themed in a fork either, because
                  it was never a token.
                */
                className="z-modal bg-surface-raised text-foreground-subtle hover:text-foreground focus-visible:outline-ring rounded-control absolute end-3 top-3 flex h-9.5 w-9.5 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:end-6 sm:top-6 sm:h-11 sm:w-11"
              >
                <svg
                  aria-hidden="true"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M6.04289 16.5413C5.65237 16.9318 5.65237 17.565 6.04289 17.9555C6.43342 18.346 7.06658 18.346 7.45711 17.9555L11.9987 13.4139L16.5408 17.956C16.9313 18.3466 17.5645 18.3466 17.955 17.956C18.3455 17.5655 18.3455 16.9323 17.955 16.5418L13.4129 11.9997L17.955 7.4576C18.3455 7.06707 18.3455 6.43391 17.955 6.04338C17.5645 5.65286 16.9313 5.65286 16.5408 6.04338L11.9987 10.5855L7.45711 6.0439C7.06658 5.65338 6.43342 5.65338 6.04289 6.0439C5.65237 6.43442 5.65237 7.06759 6.04289 7.45811L10.5845 11.9997L6.04289 16.5413Z"
                    fill="currentColor"
                  />
                </svg>
              </DialogPrimitive.Close>
            )}
            {/*
              In `bare` this is the region that scrolls, and `min-h-0` is the
              half that is easy to leave out and impossible to see: a flex
              child's minimum size is its content, so without it this refuses
              to shrink and the dialog grows past its own cap instead of
              scrolling.

              In `sections` there is no wrapper at all — the sections are the
              flex column, and `ModalBody scroll` is what takes the leftover
              height. Wrapping them would put the header and the footer inside
              the scroller, which is the one thing pinning them is for.
            */}
            <ModalPanelContext.Provider value={panel}>
              {/* The dialog is appended to the end of the document, so its outline
                  starts again — under its `h2` when it draws one. */}
              <HeadingLevelProvider level={hasTitle ? 3 : 2}>
                {sections ? (
                  children
                ) : (
                  // The tab stop `ModalBody scroll` takes below, for the layout
                  // that has no `ModalBody`.
                  //
                  // Unconditional, on `CodeBlock`'s argument: whether this
                  // scrolls is a fact about the *rendered* height and nothing in
                  // the props says so, and a `bare` dialog is exactly the one
                  // that has no header or footer to pin, so the whole panel is
                  // this box. The cost is one tab stop per `bare` dialog, ahead
                  // of its own content — which is where a reader looking for the
                  // top of a long dialog wants to land anyway.
                  <div
                    {...scrollRegion(tCommon("scroll-content"))}
                    className="focus-visible:outline-ring min-h-0 overflow-y-auto focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    {children}
                  </div>
                )}
              </HeadingLevelProvider>
            </ModalPanelContext.Provider>
          </DialogPrimitive.Content>
        </div>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

/**
 * Renders the dialog's accessible name. Prefer this over `ariaLabel`.
 *
 * It reports itself upwards as well as rendering, so the dialog above knows a
 * name exists. That is what lets a caller's `ariaLabel` be dropped when it
 * would be dead rather than left in the markup looking like it does something.
 * Radix tracks the same fact for its own `aria-labelledby` and does not expose
 * it, so this is a second count of the same thing rather than a duplicate
 * decision.
 */
export const ModalTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(function ModalTitle(props, ref) {
  const panel = React.useContext(ModalPanelContext);
  const setHasTitle = panel?.setHasTitle;

  React.useEffect(() => {
    setHasTitle?.(true);
    return () => setHasTitle?.(false);
  }, [setHasTitle]);

  return <DialogPrimitive.Title ref={ref} {...props} />;
});

/** Renders the dialog's description, associated via `aria-describedby`. */
export const ModalDescription = DialogPrimitive.Description;

const medallionVariants = cva(`${ICON_HALO} size-12`, {
  variants: {
    /**
     * The same six semantic roles `StatusChip`, `ToggleGroupItem` and
     * `Checkbox` already use, on the same `-subtle`/`-strong` pairing that
     * phase 4's contrast work settled. A fork re-brands all of them by
     * editing the token block and nothing here.
     *
     * The sources reached for `bg-teal-400/10 text-teal-400` and
     * `bg-destructive/10`. A palette step never re-themes, and an opacity on
     * a colour is a background nobody can measure a contrast against.
     */
    tone: {
      /*
       * `surface-raised`, not `surface-sunken`, and that was measured rather
       * than chosen. In the dark theme `--app-surface-sunken` is `#101828`,
       * which is *also* `--app-background` — so a sunken medallion on a
       * `#1a2231` dialog is a hole punched straight through to the page while
       * every other tone lifts. In the light theme it fails the other way:
       * `#f9fafb` on white is a tint nobody can see. `surface-raised` lifts in
       * dark (luminance .0214 against .0159) and is a visible step in light
       * (.903 against 1.0).
       *
       * `StatusChip` uses the sunken token for its own neutral and is right
       * to: it carries a border, so the shape survives a fill that matches
       * what is behind it. This has no border, so the fill is all there is.
       */
      neutral: "bg-surface-raised text-foreground-muted",
      primary: "bg-primary-subtle text-primary-strong",
      info: "bg-info-subtle text-info-strong",
      success: "bg-success-subtle text-success-strong",
      warning: "bg-warning-subtle text-warning-strong",
      danger: "bg-danger-subtle text-danger-strong",
    },
  },
  defaultVariants: { tone: "primary" },
});

export interface ModalMedallionProps
  extends
    Omit<React.ComponentPropsWithoutRef<"div">, "color">,
    VariantProps<typeof medallionVariants> {}

/**
 * The tinted glyph six of the eight sources open with.
 *
 * **One shape, at one size.** The sources drew it as a `size-16` circle, a
 * `size-12` circle and a `size-10` rounded square, and nothing distinguished
 * the three except which block it came from. A medallion that changes shape
 * according to who assembled the dialog is the same defect `menu-parts.tsx`
 * exists to prevent, and the difference carried no meaning anybody could
 * state. What *does* carry meaning is the tone.
 *
 * Decoration, so `aria-hidden`: the glyph repeats what the title says, and a
 * screen reader that announced both would say it twice. Pass a title that
 * stands without it.
 */
export function ModalMedallion({ tone, className, ...props }: ModalMedallionProps) {
  return (
    <div aria-hidden="true" className={cn(medallionVariants({ tone }), className)} {...props} />
  );
}

/**
 * A full-bleed region at the block-start of a `sections` dialog.
 *
 * It is the region and nothing else, on exactly the bargain `PopoverMedia`
 * struck: whatever goes inside is the fork's, and text laid over an arbitrary
 * picture has no contrast anybody can check. The one source with a hero band
 * filled it with two vendors' logos and twenty-four looping dots; neither is
 * the base's to ship.
 *
 * It reports itself upwards because the close button floats over this region
 * when it exists, which changes what the header below has to reserve —
 * `modal-header-inset.ts` is where that decision lives. `shrink-0`, or a tall
 * dialog steals the band's height back from it.
 */
export function ModalMedia({ className, ...props }: React.ComponentPropsWithoutRef<"div">) {
  const panel = React.useContext(ModalPanelContext);
  const setHasMedia = panel?.setHasMedia;

  React.useEffect(() => {
    setHasMedia?.(true);
    return () => setHasMedia?.(false);
  }, [setHasMedia]);

  return <div className={cn("bg-surface-raised shrink-0 overflow-hidden", className)} {...props} />;
}

export interface ModalHeaderProps extends Omit<React.ComponentPropsWithoutRef<"div">, "title"> {
  /**
   * The heading, and what names the dialog.
   *
   * Required, and that is the whole point of this component existing. Radix
   * gives the dialog `role="dialog"`, so it has an accessible name whether or
   * not anybody supplied one — an unnamed one announces as bare "dialog", and
   * every dialog in this repository did until the commit before this one.
   * `FormField` settled the shape of the fix: the wiring a component cannot
   * forget is the wiring it never writes.
   */
  title: React.ReactNode;
  /** A sentence under the title, associated as the dialog's description. */
  description?: React.ReactNode;
  /** The tinted glyph above the title. Give it a tone; the icon is yours. */
  medallion?: React.ReactNode;
  /**
   * `center` is what six of the eight sources do — medallion, title and
   * sentence stacked on the centre line. `start` is the reading-order
   * arrangement, and it is the default because a dialog that is a form reads
   * from the start edge and only a short one can afford to be centred.
   */
  align?: "start" | "center";
}

/**
 * The dialog's heading block: medallion, title, sentence.
 *
 * It reserves the room the floating close button has already taken, which is
 * the thing four call sites in this repo were doing by hand with a copied
 * `pe-14` — and doing wrong for a centred title, which needs both sides
 * reserved or it is not centred any more. `modal-header-inset.ts` owns that
 * decision because it is the half that can be silently wrong.
 */
export function ModalHeader({
  title,
  description,
  medallion,
  align = "start",
  className,
  children,
  ...props
}: ModalHeaderProps) {
  const panel = React.useContext(ModalPanelContext);
  const inset = modalHeaderInset({
    hasCloseButton: panel?.hasCloseButton ?? false,
    hasMedia: panel?.hasMedia ?? false,
    align,
  });

  return (
    <div
      className={cn(
        "flex shrink-0 flex-col gap-3 px-6 pt-6",
        align === "center" && "items-center text-center",
        inset,
        className,
      )}
      {...props}
    >
      {medallion}
      <div className="flex flex-col gap-1.5">
        <ModalTitle className="text-foreground text-theme-xl font-semibold">{title}</ModalTitle>
        {description !== undefined && description !== null && (
          <ModalDescription className="text-foreground-muted text-theme-sm leading-prose">
            {description}
          </ModalDescription>
        )}
      </div>
      {children}
    </div>
  );
}

export interface ModalBodyProps extends React.ComponentPropsWithoutRef<"div"> {
  /**
   * This region takes the leftover height and scrolls, so the header and the
   * footer stay put.
   *
   * `min-h-0` is the half that is easy to leave out and impossible to see: a
   * flex child's minimum size is its content, so without it the body grows to
   * fit and pushes the footer past the dialog's own ceiling instead of
   * scrolling. It is the same line `PopoverBody` needs, for the same reason.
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
/** The content region of a `sections` dialog. */
export function ModalBody({ scroll, className, ...props }: ModalBodyProps) {
  const t = useTranslations("common");
  return (
    <div
      // A stop is a named region, so it says what it scrolls.
      {...scrollRegionWhen(Boolean(scroll), t("scroll-content"))}
      className={cn(
        "px-6 py-5",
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

export interface ModalFooterProps extends React.ComponentPropsWithoutRef<"div"> {
  /**
   * `end` is the panel default — actions gathered on the trailing edge, which
   * mirrors with the reading direction and is what `ConfirmDialog` already
   * does.
   *
   * `fill` is what every two-button source here wanted: equal-width actions
   * spanning the dialog. A grid rather than `flex-1` on each child, because a
   * grid gives every column the same width whatever is written in it — a
   * footer whose "Cancel" is 70px and whose "Delete permanently" is 190px has
   * one comfortable target and one that is not.
   */
  layout?: "end" | "fill";
}

/**
 * The actions row.
 *
 * `border-strong`, not `border`. `menu-parts.tsx` measured the plain border
 * token laid on `surface` in the dark theme at 1.08:1 — a divider inside a
 * surface takes the stronger step or it is not a line at all.
 */
export function ModalFooter({ layout = "end", className, ...props }: ModalFooterProps) {
  return (
    <div
      className={cn(
        "border-border-strong shrink-0 gap-3 border-t px-6 py-4",
        layout === "fill" ? "grid auto-cols-fr grid-flow-col" : "flex items-center justify-end",
        className,
      )}
      {...props}
    />
  );
}
