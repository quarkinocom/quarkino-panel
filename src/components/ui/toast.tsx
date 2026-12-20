"use client";

import { useDirection } from "@radix-ui/react-direction";
import * as ToastPrimitive from "@radix-ui/react-toast";
import { useTranslations } from "next-intl";
import * as React from "react";
import { createPortal } from "react-dom";

import { usePortalContainer } from "@/components/ui/portal-container";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { DEFAULT_TOAST_LIMIT, admit } from "@/components/ui/toast-queue";
import { cn } from "@/lib/cn";

export type ToastVariant = "success" | "error" | "warning" | "info";

export interface ToastOptions {
  /** Say what happened. "Published", not "Success". */
  title: string;
  description?: string;
  variant?: ToastVariant;
  /** Where an action is reversible, undo beats asking permission first. */
  action?: { label: string; onClick: () => void };
  /** A backend may return one on failures; showing it is how support can help. */
  requestId?: string;
  /** Milliseconds. Radix pauses this on hover and on focus. */
  duration?: number;
}

/**
 * What a pending toast may say, and deliberately nothing else.
 *
 * No `action` — nothing has finished to undo. No `requestId` — nothing has
 * failed. No `duration` — unresolved is unresolved, and a report that expires
 * before its outcome arrives is a report that lied by omission.
 */
export interface PendingToastOptions {
  /** Say what is happening. "Uploading the export…", not "Loading". */
  title: string;
  description?: string;
}

/** What `toast()` hands back, for `toast.dismiss(id)`. Opaque; never shown. */
export type ToastId = number;

export interface ToastApi {
  /** Raise one, and get back its id. */
  (options: ToastOptions): ToastId;
  /**
   * Report an action still in flight — a spinner, no auto-dismiss — and get
   * back the closure that ends the report.
   *
   * `loading-and-feedback` is strict about where this belongs: an action in
   * flight lives in the control that started it, disabled for the duration.
   * Reach for a pending toast only when that control has **left the screen**
   * — a dialog that closed on submit, a bulk-action bar that cleared with the
   * selection, an upload outliving the section that started it. Where the
   * control is still visible, `Button loading` is the answer.
   *
   * Resolution is two calls, not a mutation:
   *
   * ```ts
   * const settle = toast.pending({ title: t("uploading") });
   * try { await work(); settle(); toast({ variant: "success", title: t("uploaded") }); }
   * catch (e) { settle(); toast({ variant: "error", title: t("failed"), requestId: e.requestId }); }
   * ```
   *
   * Deliberate, because Radix announces a toast **once, on mount** — mutating
   * an open toast's content in place means "Uploading…" is spoken and the
   * failure never is. Closing the pending card and raising the outcome gives
   * the outcome its own mount, its own announcement, and — for an error — its
   * own assertive urgency. The closure is idempotent, and a no-op if the
   * operator already put the card away; the outcome toast still says what
   * happened.
   */
  pending(options: PendingToastOptions): () => void;
  /**
   * Put one away by id — a toast that stopped being true, such as "Offline"
   * once the connection is back. Idempotent, and a no-op for an id that has
   * already gone.
   */
  dismiss(id: ToastId): void;
  /** Put every card away, pending ones included — what *Close all* does. */
  dismissAll(): void;
}

type QueuedToast = { id: number; open: boolean } & (
  ({ pending?: false } & ToastOptions) | ({ pending: true } & PendingToastOptions)
);

const noopToast: ToastApi = Object.assign(() => -1, {
  pending: () => () => {},
  dismiss: () => {},
  dismissAll: () => {},
});

const ToastContext = React.createContext<ToastApi>(noopToast);

/**
 * Raise a toast. `toast({ title: "Published" })`.
 *
 * The verb matters and `ux` is strict about it: if the button said Publish,
 * the toast says Published. "Success" tells the operator nothing they did not
 * already assume.
 *
 * For an action whose control has already left the screen, `toast.pending`
 * reports the wait and its return value ends the report — see `ToastApi`.
 */
export function useToast() {
  return React.useContext(ToastContext);
}

const variantClasses: Record<ToastVariant, string> = {
  success: "border-success/40 bg-success-subtle",
  error: "border-danger/40 bg-danger-subtle",
  warning: "border-warning/40 bg-warning-subtle",
  info: "border-info/40 bg-info-subtle",
};

const variantIconClasses: Record<ToastVariant, string> = {
  success: "text-success",
  error: "text-danger",
  warning: "text-warning",
  info: "text-info",
};

/**
 * Wraps the app. Owns the queue and the single viewport every toast lands in.
 *
 * Radix supplies the parts that are easy to get wrong by hand: the viewport is
 * a live region, so a toast is announced without stealing focus; the dismiss
 * timer pauses on hover *and* on focus, so an undo does not disappear before a
 * keyboard user reaches it; and `F8` jumps to the toast list from anywhere.
 *
 * Errors are announced assertively and everything else politely — Radix's
 * `foreground` and `background` types. An error interrupting is the point; a
 * save confirmation interrupting is rude.
 */
export function ToastProvider({
  children,
  limit = DEFAULT_TOAST_LIMIT,
}: {
  children: React.ReactNode;
  /**
   * How many cards may be on screen at once. The oldest leaves first,
   * and a pending card never leaves to make room — `admit` in
   * `toast-queue.ts` says why.
   */
  limit?: number;
}) {
  const t = useTranslations("feedback");
  const [toasts, setToasts] = React.useState<QueuedToast[]>([]);
  const nextId = React.useRef(0);
  const container = usePortalContainer();
  const direction = useDirection();
  const openCount = toasts.filter((item) => item.open).length;

  const close = React.useCallback(
    (id: number) =>
      setToasts((current) => current.map((t) => (t.id === id ? { ...t, open: false } : t))),
    [],
  );
  const closeAll = React.useCallback(
    () => setToasts((current) => current.map((t) => (t.open ? { ...t, open: false } : t))),
    [],
  );

  // Where focus was before it entered the stack, so *Close all* — which
  // removes the control it was pressed on, and every other one near it — can
  // hand it back rather than dropping it on `<body>`.
  const cameFrom = React.useRef<HTMLElement | null>(null);
  const stack = React.useRef<HTMLDivElement>(null);

  const viewportNode = (
    // One fixed box for the stack and *Close all*, so the two cannot drift
    // apart. `flex-col-reverse` draws the button above the stack while it
    // stays after it in the document: Radix walks the stack newest-first,
    // bottom to top, and the next Tab after the oldest card is the button
    // above it — one direction on screen and in the tab order.
    <div
      ref={stack}
      onFocusCapture={(event) => {
        const from = event.relatedTarget;
        if (from instanceof HTMLElement && !stack.current?.contains(from)) cameFrom.current = from;
      }}
      // Pointer events only while it holds a toast. Empty, it is still a
      // fixed box with the viewport's padding in it, over the bottom end of
      // the screen — which on a phone is the bottom bar's More, and a tap
      // there landed on nothing anybody could see. Radix makes its own empty
      // region pointer-transparent; this wrapper has to say the same.
      className="z-toast pointer-events-none fixed end-0 bottom-0 flex w-full max-w-100 flex-col-reverse has-[li]:pointer-events-auto print:hidden"
    >
      <ToastPrimitive.Viewport
        // Radix's own default is English, and it is the landmark name a
        // screen reader lists: "Notifications (F8)". The placeholder is
        // handed through as itself, because Radix fills in `{hotkey}` from
        // the key it actually binds.
        label={t("toast-region", { hotkey: "{hotkey}" })}
        className="m-0 flex list-none flex-col gap-3 p-6 outline-none"
      />
      {/* Outside the viewport, so it is outside every toast and out of what
          Radix announces — a control is not news. From two cards up: with
          one, its own Dismiss is the same act. */}
      {openCount > 1 && (
        <div className="flex justify-end px-6">
          <Button
            size="sm"
            variant="outline"
            className="shadow-theme-lg"
            onClick={() => {
              const back = cameFrom.current;
              closeAll();
              if (back?.isConnected) back.focus();
            }}
          >
            {t("close-all", { count: openCount })}
          </Button>
        </div>
      )}
    </div>
  );
  const viewport = container ? createPortal(viewportNode, container) : null;

  // Removed only once Radix has finished animating it out, so the exit is not
  // cut off by the element disappearing underneath it.
  const remove = React.useCallback(
    (id: number) => setToasts((current) => current.filter((t) => t.id !== id)),
    [],
  );

  const toast = React.useMemo<ToastApi>(() => {
    const raise = ((options: ToastOptions) => {
      const id = nextId.current++;
      setToasts((current) => admit(current, { ...options, id, open: true } as QueuedToast, limit));
      return id;
    }) as ToastApi;
    raise.pending = (options: PendingToastOptions) => {
      const id = nextId.current++;
      setToasts((current) =>
        admit(current, { ...options, pending: true, id, open: true } as QueuedToast, limit),
      );
      return () => close(id);
    };
    raise.dismiss = close;
    raise.dismissAll = closeAll;
    return raise;
  }, [close, closeAll, limit]);

  return (
    <ToastContext.Provider value={toast}>
      {/* The viewport sits at the *end* edge, so the dismiss gesture travels
          toward the near edge — physically right in LTR, left in RTL. Radix
          has no logical value here, so the physical one is derived rather
          than hardcoded; a Persian operator flinging a toast toward its own
          edge must not watch it snap back. */}
      <ToastPrimitive.Provider
        swipeDirection={direction === "rtl" ? "left" : "right"}
        // Spoken before every toast, and Radix's default is the English word.
        label={t("toast-label")}
      >
        {children}
        {toasts.map((item) => (
          <ToastItem key={item.id} item={item} onClose={close} onRemove={remove} />
        ))}
        {/* Into the app's single portal root, like every other layer. A
            `position: fixed` viewport still gets trapped by an ancestor with a
            transform, and the sidebar has one. React portals carry context, so
            the viewport keeps its Provider. */}
        {viewport}
      </ToastPrimitive.Provider>
    </ToastContext.Provider>
  );
}

function ToastItem({
  item,
  onClose,
  onRemove,
}: {
  item: QueuedToast;
  onClose: (id: number) => void;
  onRemove: (id: number) => void;
}) {
  const t = useTranslations("feedback");
  // Narrowed on the discriminant itself, not on a derived flag, so the
  // outcome-only fields stay type-refused on a pending entry.
  const variant = item.pending ? null : (item.variant ?? "info");
  const action = item.pending ? undefined : item.action;
  const requestId = item.pending ? undefined : item.requestId;

  return (
    <ToastPrimitive.Root
      open={item.open}
      // A pending report has no honest expiry: it ends when its outcome
      // arrives, or when the operator puts it away. Radix takes Infinity as
      // "no timer" rather than as a very long one.
      duration={item.pending ? Infinity : (item.duration ?? 6000)}
      // Assertive for a failure, polite for everything else.
      type={variant === "error" ? "foreground" : "background"}
      onOpenChange={(open) => !open && onClose(item.id)}
      onAnimationEnd={() => !item.open && onRemove(item.id)}
      className={cn(
        "shadow-theme-lg rounded-panel flex items-start gap-3 border p-4",
        "data-[state=open]:animate-toast-in data-[state=closed]:animate-toast-out",
        // The card follows the finger. The delta is a pointer measurement, so
        // the physical axis is the correct one; which way counts as "dismiss"
        // is decided at the provider, from the writing direction.
        "data-[swipe=move]:translate-x-(--radix-toast-swipe-move-x) data-[swipe=move]:transition-none",
        "data-[swipe=cancel]:translate-x-0 data-[swipe=cancel]:transition-transform",
        // A completed fling leaves the card where the finger let go and fades
        // it from there. Without this it snaps back to rest for the length of
        // the exit — one frame that reads as the gesture being refused, which
        // is why `toast-out` animates no translate of its own.
        "data-[swipe=end]:translate-x-(--radix-toast-swipe-end-x)",
        variant ? variantClasses[variant] : "border-border-strong bg-surface",
      )}
    >
      <span
        className={cn(
          "mt-0.5 shrink-0",
          variant ? variantIconClasses[variant] : "text-foreground-muted",
        )}
      >
        {/* The spinner is decoration here — no label, hidden from the reader —
            because the title already says what is in flight, and `Spinner`'s
            own doc is explicit that a control saying so does not need the
            glyph to repeat it. */}
        {variant ? <VariantIcon variant={variant} /> : <Spinner size="md" />}
      </span>

      {/* `break-words` for the reason `Breadcrumb` records: `min-w-0` lets the
          column shrink, and a token longer than the column then pushes out of
          it rather than wrapping. Measured — a description carrying one
          unbreakable identifier painted 62px past the card's own edge, and in
          a right-to-left panel that is off the side of the page. Every line
          here can carry one: a failure quotes what failed. */}
      <div className="min-w-0 flex-1 break-words">
        <ToastPrimitive.Title className="text-theme-sm text-foreground font-medium">
          {item.title}
        </ToastPrimitive.Title>
        {item.description && (
          <ToastPrimitive.Description className="text-theme-xs text-foreground-muted leading-prose mt-0.5">
            {item.description}
          </ToastPrimitive.Description>
        )}
        {requestId && (
          <p className="text-theme-xs text-foreground-subtle mt-1.5">
            {t("request-id")}{" "}
            <span dir="ltr" className="font-mono">
              {requestId}
            </span>
          </p>
        )}
        {action && (
          <ToastPrimitive.Action
            asChild
            // What a screen reader is told the alternative is, if the toast is
            // gone before they reach it.
            altText={action.label}
          >
            <button
              type="button"
              onClick={action.onClick}
              // 44px where a finger is doing the pointing, `responsive`'s
              // number, in CSS rather than through a hook — the idiom
              // `hit-slop.ts` argues for. This is the undo, on the surface
              // most likely to be read on a phone, and it drew 30px tall on
              // every device.
              //
              // **Not a `Button`, and it stays that way.** A toast's
              // action is a bordered chip on the toast's own type scale
              // (`text-theme-xs`, a border rather than `Button`'s inset ring),
              // sized to sit under two lines of copy inside a surface that is
              // already tone-coloured. Reaching for the primitive here would
              // put a panel-weight control inside a notification.
              className="border-border-strong text-theme-xs text-foreground hover:bg-surface focus-visible:outline-ring rounded-control mt-2 inline-flex items-center border px-3 py-1.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-(--tap-target)"
            >
              {action.label}
            </button>
          </ToastPrimitive.Action>
        )}
      </div>

      <ToastPrimitive.Close
        aria-label={t("dismiss")}
        // 22px drawn, 44px on a coarse pointer. The glyph stays the size it
        // was — a bigger cross would read as a different control — so the
        // target grows around it and the box centres it, which at 22px is
        // what the padding was already doing.
        //
        // The copy stays for a mechanical reason as well as that
        // one: this *is* Radix's `Close`, which draws the element itself. A
        // `Button` here would be `asChild` around a primitive whose whole
        // contract is the dismissal, to inherit a 36px square this control
        // deliberately is not.
        className="text-foreground-subtle hover:text-foreground focus-visible:outline-ring rounded-control inline-flex shrink-0 items-center justify-center p-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:size-(--tap-target)"
      >
        <svg aria-hidden="true" className="h-3.5 w-3.5" viewBox="0 0 12 12" fill="none">
          <path
            d="M3 3l6 6M9 3l-6 6"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </ToastPrimitive.Close>
    </ToastPrimitive.Root>
  );
}

function VariantIcon({ variant }: { variant: ToastVariant }) {
  if (variant === "success") {
    return (
      <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M6.5 10.2l2.3 2.3 4.7-4.7"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (variant === "error") {
    return (
      <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M7.5 7.5l5 5M12.5 7.5l-5 5"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 20 20" fill="none">
      <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.5" />
      <path
        d={variant === "warning" ? "M10 6v5M10 13.6v.4" : "M10 9.2v5M10 6v.4"}
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}
