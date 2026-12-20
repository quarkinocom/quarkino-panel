"use client";

import { useTranslations } from "next-intl";
import * as React from "react";
import { createPortal } from "react-dom";

import { usePortalContainer } from "@/components/ui/portal-container";
import { usePublishedHeight } from "@/hooks/usePublishedHeight";
import { cn } from "@/lib/cn";
import { savedGeometry, saveLayout } from "@/lib/windows/persistence";
import {
  MAX_WINDOWS,
  cascadePosition,
  clampAll,
  closeWindow,
  cycleFocus,
  emptyWindows,
  focusWindow,
  minimisedWindows,
  moveWindow,
  openWindow,
  resizeWindow,
  setMaximised,
  setMinimised,
  snapWindow,
  type SnapTarget,
  type Viewport,
  type WindowsState,
  type WindowState,
} from "@/lib/windows/store";

/** What a caller opens. Geometry is optional — persistence or a cascade decides. */
export interface OpenWindowRequest {
  id: string;
  /** Already translated, or a record's own name. The base titles nothing. */
  title: string;
  content: React.ReactNode;
  width?: number;
  height?: number;
}

interface WindowManagerValue {
  state: WindowsState;
  open: (request: OpenWindowRequest) => void;
  close: (id: string) => void;
  focus: (id: string) => void;
  minimise: (id: string, minimised: boolean) => void;
  maximise: (id: string, maximised: boolean) => void;
  /** True while a window is minimised or the tab is hidden — a caller suspends on it. */
  isSuspended: (id: string) => boolean;
}

const WindowManagerContext = React.createContext<WindowManagerValue | null>(null);

export function useWindowManager(): WindowManagerValue {
  const value = React.useContext(WindowManagerContext);
  if (!value) throw new Error("useWindowManager() outside a <WindowProvider>");
  return value;
}

/** Arrow keys move by this; a modifier moves faster, per the skill. */
const STEP = 16;
const FAST_STEP = 64;

/**
 * The window system: state, chrome, taskbar and the mobile fallback.
 *
 * Everything renders into the one shared portal root, so no ancestor's
 * transform can trap a window in a stacking context — which is what made
 * `z-99999` necessary in the inherited code and what makes it unnecessary now.
 * A window's stacking is `calc(var(--z-index-window) + offset)`, so **no
 * number from the band appears in this file at all** and a window cannot be
 * given a value outside it.
 */
export function WindowProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<WindowsState>(emptyWindows);
  const [content, setContent] = React.useState<Record<string, React.ReactNode>>({});
  const [hidden, setHidden] = React.useState(false);

  const viewport = React.useRef<Viewport>({ width: 1280, height: 800 });
  const measure = React.useCallback((): Viewport => {
    if (typeof window !== "undefined") {
      viewport.current = { width: window.innerWidth, height: window.innerHeight };
    }
    return viewport.current;
  }, []);

  /**
   * A hidden tab suspends every window, not only the minimised ones.
   *
   * `window-manager` couples lifecycle to cost: four log streams running in a
   * background tab is four connections nobody is reading. The flag is exposed
   * rather than acted on here, because only the content knows whether its
   * stream can drop messages or must not.
   */
  React.useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // A resized viewport brings every window back inside it, for the same reason
  // a restored layout is clamped: a window the operator cannot see is a window
  // they cannot move.
  React.useEffect(() => {
    const onResize = () => setState((current) => clampAll(current, measure()));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [measure]);

  // Written after a change settles, never per pointer move.
  React.useEffect(() => {
    if (state.windows.length) saveLayout(state.windows);
  }, [state.windows]);

  const open = React.useCallback(
    (request: OpenWindowRequest) => {
      const size = measure();
      setContent((current) => ({ ...current, [request.id]: request.content }));
      setState((current) => {
        // Persistence is applied at open time, per identity — which is also
        // why there is no restore effect to disagree with the server's HTML.
        const saved = savedGeometry(request.id, size);
        const position = saved ?? cascadePosition(current, size);
        return openWindow(current, {
          id: request.id,
          title: request.title,
          inlineStart: position.inlineStart,
          top: position.top,
          width: saved?.width ?? request.width ?? 480,
          height: saved?.height ?? request.height ?? 320,
          minimised: saved?.minimised ?? false,
          maximised: saved?.maximised ?? false,
        });
      });
    },
    [measure],
  );

  const close = React.useCallback((id: string) => {
    // Content goes with the window: closed means torn down, and holding a
    // React tree for a window nobody can see is the leak this is about.
    setContent((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
    setState((current) => closeWindow(current, id));
  }, []);

  const value = React.useMemo<WindowManagerValue>(
    () => ({
      state,
      open,
      close,
      focus: (id) => setState((current) => focusWindow(current, id)),
      minimise: (id, minimised) => setState((current) => setMinimised(current, id, minimised)),
      maximise: (id, maximised) => setState((current) => setMaximised(current, id, maximised)),
      isSuspended: (id) => hidden || (findMinimised(state, id) ?? false),
    }),
    [state, open, close, hidden],
  );

  return (
    <WindowManagerContext.Provider value={value}>
      {children}
      <WindowLayer state={state} setState={setState} content={content} measure={measure} />
    </WindowManagerContext.Provider>
  );
}

function findMinimised(state: WindowsState, id: string): boolean | undefined {
  return state.windows.find((window) => window.id === id)?.minimised;
}

type Mode = "idle" | "move" | "resize";

function WindowLayer({
  state,
  setState,
  content,
  measure,
}: {
  state: WindowsState;
  setState: React.Dispatch<React.SetStateAction<WindowsState>>;
  content: Record<string, React.ReactNode>;
  measure: () => Viewport;
}) {
  const container = usePortalContainer();
  const [announcement, setAnnouncement] = React.useState("");
  // The tray is fixed over the bottom of the page, so the page has to know how
  // much of it is covered — the same bargain as the header and the bottom bar
  //. Removed with the tray, so an empty one covers nothing.
  const publishTray = usePublishedHeight("--window-tray-height");

  /**
   * F6 cycles, which is the platform convention for moving between panes.
   *
   * Deliberately not a letter: a window's content is a log view with a search
   * box in it, and a single-key global shortcut would eat the operator's
   * typing. The per-window keys below are safe only because they live on the
   * title bar, which is not a text field.
   */
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "F6") return;
      event.preventDefault();
      setState((current) => cycleFocus(current, event.shiftKey ? -1 : 1));
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [setState]);

  if (!container) return null;

  /**
   * In the order they were opened, **not** the order they stack in.
   *
   * Rendering in stacking order moved a frame to the end of the list every
   * time it was raised, and a pointer press raises. A browser fires no `click`
   * on a node that moved between `pointerdown` and `pointerup`, so the first
   * click on anything in a window behind another — its Minimise, its content —
   * only raised it, and the operator had to click again. The keyboard path was
   * never affected, which is how every gate stayed green.
   *
   * What paints on top is `Z_SLOTS` (the frame's `z-index`), which never
   * needed the DOM order. F6 cycles by the store's stacking order and focus
   * return reads `focusedId`, so neither moves. What the stable order changes
   * is Tab and a screen reader's reading order between windows, and opening
   * order is the one that stays put while the operator works.
   */
  const open = state.windows.filter((window) => !window.minimised);
  const minimised = minimisedWindows(state);
  if (!state.windows.length) return null;

  return createPortal(
    <>
      {/* Below `lg` the system is one full-screen view at a time with a
          switcher — the same set, a different presentation. Floating panels on
          a phone do not work and shrinking them is not an answer. */}
      <div className="lg:hidden">
        <MobileWindows state={state} setState={setState} content={content} />
      </div>

      <div className="hidden lg:block">
        {open.map((window) => (
          <WindowFrame
            key={window.id}
            window={window}
            focused={state.focusedId === window.id}
            setState={setState}
            measure={measure}
            announce={setAnnouncement}
          >
            {content[window.id]}
          </WindowFrame>
        ))}
      </div>

      {minimised.length > 0 && (
        // Minimised windows go somewhere visible. One that vanishes is one the
        // operator has lost, and they will open a second.
        <div
          ref={publishTray}
          data-window-tray=""
          className="z-chrome border-border bg-surface inset-inline-0 fixed bottom-0 hidden gap-2 border-t p-2 lg:flex print:hidden"
        >
          {minimised.map((window) => (
            <button
              key={window.id}
              type="button"
              onClick={() => setState((current) => setMinimised(current, window.id, false))}
              className="border-border-strong bg-surface-raised text-theme-xs text-foreground-muted hover:text-foreground focus-visible:outline-ring rounded-control border px-3 py-1.5 focus-visible:outline-2"
            >
              {window.title}
            </button>
          ))}
        </div>
      )}

      {/* Move and resize are modes, so entering one and its result are both
          announced — otherwise a keyboard user presses an arrow and has no way
          to know whether anything happened. */}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>,
    container,
  );
}

function WindowFrame({
  window: win,
  focused,
  setState,
  measure,
  announce,
  children,
}: {
  window: WindowState;
  focused: boolean;
  setState: React.Dispatch<React.SetStateAction<WindowsState>>;
  measure: () => Viewport;
  announce: (message: string) => void;
  children: React.ReactNode;
}) {
  const t = useTranslations("windows");
  const [mode, setMode] = React.useState<Mode>("idle");

  const geometry = win.maximised
    ? { insetInlineStart: 0, top: 0, width: "100%", height: "100%" }
    : {
        // From the inline start, so the same stored number puts the window in
        // the mirrored place rather than the wrong one.
        insetInlineStart: win.inlineStart,
        top: win.top,
        width: win.width,
        height: win.height,
      };

  const onTitleKeyDown = (event: React.KeyboardEvent) => {
    const step = event.shiftKey ? FAST_STEP : STEP;
    const viewport = measure();

    if (event.key === "m" || event.key === "M") {
      setMode("move");
      announce(t("move-mode", { window: win.title }));
      return;
    }
    if (event.key === "r" || event.key === "R") {
      setMode("resize");
      announce(t("resize-mode", { window: win.title }));
      return;
    }
    if (event.key === "Escape" || event.key === "Enter") {
      if (mode === "idle") return;
      event.preventDefault();
      setMode("idle");
      announce(
        mode === "move"
          ? t("moved", { x: Math.round(win.inlineStart), y: Math.round(win.top) })
          : t("resized", { width: Math.round(win.width), height: Math.round(win.height) }),
      );
      return;
    }

    // Snap by edge name, so one key does the mirrored thing in both
    // directions without this component knowing which one it is in.
    const snaps: Record<string, SnapTarget> = {
      "1": "start",
      "2": "end",
      "3": "top",
      "4": "bottom",
      "0": "full",
    };
    const snap = snaps[event.key];
    if (snap) {
      event.preventDefault();
      setState((current) => snapWindow(current, win.id, snap, viewport));
      announce(t("snapped", { window: win.title }));
      return;
    }

    if (mode === "idle" || !event.key.startsWith("Arrow")) return;
    event.preventDefault();

    // `ArrowStart` does not exist, so the mirroring happens here: in a
    // right-to-left document the leading edge is the right one, and an arrow
    // that moved a window the wrong way would be the single most obviously
    // broken thing in the system.
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const towardsEnd = rtl ? "ArrowLeft" : "ArrowRight";
    const towardsStart = rtl ? "ArrowRight" : "ArrowLeft";

    const inline = event.key === towardsEnd ? step : event.key === towardsStart ? -step : 0;
    const block = event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0;

    setState((current) =>
      mode === "move"
        ? moveWindow(current, win.id, { inlineStart: inline, top: block }, viewport)
        : resizeWindow(current, win.id, { width: inline, height: block }, viewport),
    );
  };

  return (
    <section
      // A non-modal dialog: it does not block the page, which is the whole
      // difference between a window and a dialog.
      role="dialog"
      aria-label={win.title}
      aria-modal="false"
      onPointerDown={() => setState((current) => focusWindow(current, win.id))}
      style={{
        ...geometry,
        position: "fixed",
        // The band lives only in CSS. No number from it appears in this file,
        // so a window cannot be given a value outside it.
        zIndex: `calc(var(--z-index-window) + ${win.offset})`,
      }}
      className={cn(
        "border-border bg-surface shadow-theme-lg rounded-surface flex flex-col overflow-hidden border",
        // Unmistakable which window the keyboard is pointing at. An operator
        // with four open needs to know without guessing.
        focused ? "ring-primary ring-2" : "opacity-95",
      )}
    >
      <div
        tabIndex={0}
        // `application`, because the keys here are the window's rather than
        // the screen reader's: M and R start a move and a resize, and in a
        // screen reader's browse mode those are its own quick-navigation keys,
        // so without it they never arrive. It is also the role that says what
        // this is — a focusable handle with a keyboard of its own — where a
        // `<div>` with a tab stop said nothing at all.
        role="application"
        onKeyDown={onTitleKeyDown}
        onBlur={() => setMode("idle")}
        // Names the window and says what the keys do, because a title bar that
        // is focusable and silent is a control nobody discovers.
        aria-label={t("chrome", { window: win.title })}
        aria-describedby={`${win.id}-hint`}
        className={cn(
          "border-border-strong bg-surface-raised focus-visible:outline-ring flex cursor-move items-center gap-2 border-b px-3 py-2 focus-visible:outline-2 focus-visible:-outline-offset-2",
          mode !== "idle" && "bg-primary-subtle",
        )}
      >
        <span className="text-theme-sm text-foreground min-w-0 flex-1 truncate font-medium">
          {win.title}
        </span>
        <span id={`${win.id}-hint`} className="sr-only">
          {t("keys")}
        </span>
        <ChromeButton
          label={t("minimise", { window: win.title })}
          onClick={() => setState((current) => setMinimised(current, win.id, true))}
        >
          –
        </ChromeButton>
        <ChromeButton
          label={
            win.maximised
              ? t("restore", { window: win.title })
              : t("maximise", { window: win.title })
          }
          onClick={() => setState((current) => setMaximised(current, win.id, !win.maximised))}
        >
          {win.maximised ? "❐" : "□"}
        </ChromeButton>
        <ChromeButton
          label={t("close", { window: win.title })}
          onClick={() => setState((current) => closeWindow(current, win.id))}
        >
          ×
        </ChromeButton>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-3">{children}</div>

      {!win.maximised && (
        <ResizeCorner
          onResize={(delta) =>
            setState((current) => resizeWindow(current, win.id, delta, measure()))
          }
          label={t("resize", { window: win.title })}
        />
      )}
    </section>
  );
}

function ChromeButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="text-foreground-subtle hover:text-foreground focus-visible:outline-ring rounded-control flex h-6 w-6 items-center justify-center transition-colors focus-visible:outline-2"
    >
      {children}
    </button>
  );
}

/**
 * The pointer path for resizing. The keyboard path is on the title bar, and it
 * is the one that had to exist — a drag-only window system is unusable without
 * a mouse, and the operator this is built for often prefers the keyboard.
 */
function ResizeCorner({
  onResize,
  label,
}: {
  onResize: (delta: { width: number; height: number }) => void;
  label: string;
}) {
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const target = event.currentTarget;
    const rtl = getComputedStyle(target).direction === "rtl";
    let lastX = event.clientX;
    let lastY = event.clientY;
    target.setPointerCapture(event.pointerId);

    const move = (moveEvent: PointerEvent) => {
      // Negated in RTL: dragging the corner *outward* must grow the window in
      // both directions, and `clientX` does not know which way outward is.
      onResize({
        width: (moveEvent.clientX - lastX) * (rtl ? -1 : 1),
        height: moveEvent.clientY - lastY,
      });
      lastX = moveEvent.clientX;
      lastY = moveEvent.clientY;
    };
    const up = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
  };

  return (
    <div
      aria-hidden="true"
      title={label}
      onPointerDown={onPointerDown}
      className="hover:bg-border-strong rounded-ss-control absolute end-0 bottom-0 h-4 w-4 cursor-nwse-resize touch-none"
    />
  );
}

/**
 * The phone answer: one window at a time, with a switcher.
 *
 * Move and resize are **not rendered** rather than rendered and inert —
 * `window-manager` is explicit that a dead control is worse than an absent
 * one, because the operator spends time working out why it does nothing.
 */
function MobileWindows({
  state,
  setState,
  content,
}: {
  state: WindowsState;
  setState: React.Dispatch<React.SetStateAction<WindowsState>>;
  content: Record<string, React.ReactNode>;
}) {
  const t = useTranslations("windows");
  const shown = state.windows.find((window) => window.id === state.focusedId) ?? state.windows[0];
  if (!shown) return null;

  return (
    <div className="z-window bg-surface fixed inset-0 flex flex-col">
      <div className="border-border flex items-center gap-2 overflow-x-auto border-b p-2">
        {state.windows.map((window) => (
          <button
            key={window.id}
            type="button"
            aria-current={window.id === shown.id ? "true" : undefined}
            onClick={() => setState((current) => focusWindow(current, window.id))}
            className={cn(
              "text-theme-xs rounded-control shrink-0 px-3 py-1.5 transition-colors",
              window.id === shown.id
                ? "bg-primary-subtle text-primary-strong font-medium"
                : "text-foreground-muted hover:bg-surface-raised",
            )}
          >
            {window.title}
          </button>
        ))}
        <button
          type="button"
          aria-label={t("close", { window: shown.title })}
          onClick={() => setState((current) => closeWindow(current, shown.id))}
          className="text-foreground-subtle hover:text-foreground rounded-control ms-auto flex h-8 w-8 shrink-0 items-center justify-center"
        >
          ×
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3">{content[shown.id]}</div>
    </div>
  );
}

export { MAX_WINDOWS };
