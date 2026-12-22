"use client";

import dynamic from "next/dynamic";
import * as React from "react";

import { savedGeometry, saveLayout } from "@/lib/windows/persistence";
import {
  MAX_WINDOWS,
  cascadePosition,
  clampAll,
  closeWindow,
  cycleFocus,
  emptyWindows,
  focusWindow,
  openWindow,
  setMaximised,
  setMinimised,
  type Viewport,
  type WindowsState,
} from "@/lib/windows/store";

/**
 * The frames, the tray and the phone's switcher, which exist only while a
 * window is open. The provider is in every page's shell and most pages never
 * open one, so the chrome arrives with the first window rather than in every
 * first load.
 */
const WindowLayer = dynamic(() => import("./window-layer"), { ssr: false });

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

  /**
   * F6 cycles, which is the platform convention for moving between panes.
   *
   * Deliberately not a letter: a window's content is a log view with a search
   * box in it, and a single-key global shortcut would eat the operator's
   * typing. The per-window keys in `window-layer.tsx` are safe only because
   * they live on the title bar, which is not a text field. Held here rather
   * than by the frames, so it is the same key whether or not a window has
   * been drawn yet.
   */
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "F6") return;
      event.preventDefault();
      setState((current) => cycleFocus(current, event.shiftKey ? -1 : 1));
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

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
      {/* Nothing to draw until a window is open, and so nothing to load. */}
      {state.windows.length > 0 && (
        <WindowLayer state={state} setState={setState} content={content} measure={measure} />
      )}
    </WindowManagerContext.Provider>
  );
}

function findMinimised(state: WindowsState, id: string): boolean | undefined {
  return state.windows.find((window) => window.id === id)?.minimised;
}

export { MAX_WINDOWS };
