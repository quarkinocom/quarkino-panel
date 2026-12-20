/**
 * The window model, as pure state.
 *
 * `window-manager` calls this the most stateful subsystem in the base and the
 * one whose failures are least visible in a screenshot — which is exactly why
 * the model lives here, in a module with no DOM in it, and the component below
 * only draws what it says. Every rule that is easy to get wrong is a function
 * that can be tested: the cap, the raise order, the viewport clamp, and the
 * mirroring.
 *
 * **Geometry is direction-neutral.** Positions are an offset from the
 * *inline start* edge, not from the left. Storing "200px from the left" and
 * reading it in a right-to-left panel puts the window somewhere the operator
 * did not leave it — and that is a bug nobody finds by looking at an English
 * screen.
 */

/**
 * How many windows may be open at once.
 *
 * The skill is explicit that a cap exists and is enforced: an operator who
 * opens thirty log streams has made a mistake the interface should prevent
 * rather than honour. Six, because the driving case is four machines' logs
 * side by side and a ceiling that binds at the intended use is not a ceiling.
 */
export const MAX_WINDOWS = 6;

/** Smallest a window may be dragged to. Below this the chrome has no room for its own controls. */
export const MIN_WINDOW_SIZE = { width: 280, height: 160 };

/**
 * How many stacking slots the window band holds.
 *
 * The band itself is `--z-index-window` to `--z-index-window-max` in
 * `globals.css`, and **no number from it appears here**: a window renders with
 * `calc(var(--z-index-window) + offset)`, so the scale has exactly one home
 * and a window can never be given a value outside it.
 */
export const Z_SLOTS = 800;

export interface WindowGeometry {
  /** From the inline **start** edge — the left in LTR, the right in RTL. */
  inlineStart: number;
  top: number;
  width: number;
  height: number;
}

export interface WindowState extends WindowGeometry {
  /** Stable across reloads; this is what persistence is keyed on. */
  id: string;
  /** Already translated, or a record's own name. The base titles nothing. */
  title: string;
  minimised: boolean;
  maximised: boolean;
  /** Position within the band, not a z-index. Raising is reordering these. */
  offset: number;
}

export interface WindowsState {
  windows: WindowState[];
  focusedId: string | null;
}

export interface Viewport {
  width: number;
  height: number;
}

export const emptyWindows: WindowsState = { windows: [], focusedId: null };

/** Where a window snaps to. Named by edge rather than by side, so RTL needs no branch. */
export type SnapTarget =
  | "start"
  | "end"
  | "top"
  | "bottom"
  | "start-top"
  | "start-bottom"
  | "end-top"
  | "end-bottom"
  | "full";

/* ---- Reading ------------------------------------------------------------ */

export function findWindow(state: WindowsState, id: string): WindowState | undefined {
  return state.windows.find((window) => window.id === id);
}

/** Open windows in stacking order, lowest first. What a renderer iterates. */
export function stackingOrder(state: WindowsState): WindowState[] {
  return [...state.windows].sort((a, b) => a.offset - b.offset);
}

/** What the taskbar shows. Minimised windows must go somewhere visible. */
export function minimisedWindows(state: WindowsState): WindowState[] {
  return state.windows.filter((window) => window.minimised);
}

/* ---- Opening and closing ------------------------------------------------ */

/**
 * Open a window, or focus the one already open with that id.
 *
 * Re-opening is focusing on purpose: an operator who clicks the same log twice
 * means "show me that", not "give me two of them", and two windows of one
 * thing is how a duplicate connection gets opened without anybody noticing.
 */
export function openWindow(
  state: WindowsState,
  window: Omit<WindowState, "offset" | "minimised" | "maximised"> &
    Partial<Pick<WindowState, "minimised" | "maximised">>,
): WindowsState {
  const existing = findWindow(state, window.id);
  if (existing) {
    return focusWindow(
      existing.minimised ? setMinimised(state, window.id, false) : state,
      window.id,
    );
  }
  if (state.windows.length >= MAX_WINDOWS) return state;

  const opened: WindowState = {
    minimised: false,
    maximised: false,
    ...window,
    offset: nextOffset(state),
  };
  return normalise({ windows: [...state.windows, opened], focusedId: opened.id });
}

/**
 * Close one, and hand focus to whatever is now on top.
 *
 * Leaving `focusedId` pointing at a window that no longer exists is how a
 * keyboard user ends up pressing shortcuts into nothing.
 */
export function closeWindow(state: WindowsState, id: string): WindowsState {
  const windows = state.windows.filter((window) => window.id !== id);
  if (windows.length === state.windows.length) return state;
  const focusedId =
    state.focusedId === id ? (topmost({ windows, focusedId: null })?.id ?? null) : state.focusedId;
  return normalise({ windows, focusedId });
}

/* ---- Focus and stacking ------------------------------------------------- */

export function focusWindow(state: WindowsState, id: string): WindowsState {
  const target = findWindow(state, id);
  if (!target) return state;
  if (state.focusedId === id && target.offset === highestOffset(state)) return state;
  const raised = state.windows.map((window) =>
    window.id === id ? { ...window, offset: nextOffset(state) } : window,
  );
  return normalise({ windows: raised, focusedId: id });
}

/**
 * Move focus to the next or previous window, skipping minimised ones.
 *
 * Cycling into a minimised window would focus something the operator cannot
 * see, which is worse than not cycling at all. Wraps, because a cycle that
 * stops at the end is a list.
 */
export function cycleFocus(state: WindowsState, direction: 1 | -1): WindowsState {
  const open = stackingOrder(state).filter((window) => !window.minimised);
  if (open.length === 0) return state;
  const current = open.findIndex((window) => window.id === state.focusedId);
  const next = open[(current + direction + open.length) % open.length];
  // The remainder is always an index `open` has, since it is not empty; this
  // only tells the compiler what the arithmetic already guarantees.
  if (!next) return state;
  return focusWindow(state, next.id);
}

function topmost(state: WindowsState): WindowState | undefined {
  return stackingOrder(state)
    .filter((window) => !window.minimised)
    .at(-1);
}

function highestOffset(state: WindowsState): number {
  return state.windows.reduce((highest, window) => Math.max(highest, window.offset), -1);
}

function nextOffset(state: WindowsState): number {
  return highestOffset(state) + 1;
}

/**
 * Re-pack the offsets to 0, 1, 2… after every change.
 *
 * Without it, raising a window a few hundred times walks the offsets past the
 * band and into the modal layer — a window painting over a dialog, appearing
 * only after a long session, which is precisely the class of bug the single
 * layering scale exists to prevent. Re-packing keeps the relative order and
 * makes the ceiling unreachable rather than merely distant.
 */
function normalise(state: WindowsState): WindowsState {
  const ordered = stackingOrder(state);
  return {
    focusedId: state.focusedId,
    windows: state.windows.map((window) => ({
      ...window,
      offset: ordered.findIndex((other) => other.id === window.id),
    })),
  };
}

/* ---- Geometry ----------------------------------------------------------- */

export function setMinimised(state: WindowsState, id: string, minimised: boolean): WindowsState {
  const next = {
    ...state,
    windows: state.windows.map((window) => (window.id === id ? { ...window, minimised } : window)),
  };
  if (!minimised) return focusWindow(next, id);
  // Minimising hands focus on, for the same reason closing does.
  return state.focusedId === id ? { ...next, focusedId: topmost(next)?.id ?? null } : next;
}

export function setMaximised(state: WindowsState, id: string, maximised: boolean): WindowsState {
  return focusWindow(
    {
      ...state,
      windows: state.windows.map((window) =>
        window.id === id ? { ...window, maximised, minimised: false } : window,
      ),
    },
    id,
  );
}

/** Move by a delta, clamped so a window can never be dragged out of reach. */
export function moveWindow(
  state: WindowsState,
  id: string,
  delta: { inlineStart: number; top: number },
  viewport: Viewport,
): WindowsState {
  return withGeometry(state, id, (window) => ({
    ...window,
    ...clampGeometry(
      {
        ...window,
        inlineStart: window.inlineStart + delta.inlineStart,
        top: window.top + delta.top,
      },
      viewport,
    ),
  }));
}

/** Resize by a delta, floored at the minimum and capped at the viewport. */
export function resizeWindow(
  state: WindowsState,
  id: string,
  delta: { width: number; height: number },
  viewport: Viewport,
): WindowsState {
  return withGeometry(state, id, (window) => ({
    ...window,
    ...clampGeometry(
      { ...window, width: window.width + delta.width, height: window.height + delta.height },
      viewport,
    ),
  }));
}

export function snapWindow(
  state: WindowsState,
  id: string,
  target: SnapTarget,
  viewport: Viewport,
): WindowsState {
  const half = { width: Math.round(viewport.width / 2), height: Math.round(viewport.height / 2) };
  const geometry: Record<SnapTarget, WindowGeometry> = {
    start: { inlineStart: 0, top: 0, width: half.width, height: viewport.height },
    end: {
      inlineStart: half.width,
      top: 0,
      width: viewport.width - half.width,
      height: viewport.height,
    },
    top: { inlineStart: 0, top: 0, width: viewport.width, height: half.height },
    bottom: {
      inlineStart: 0,
      top: half.height,
      width: viewport.width,
      height: viewport.height - half.height,
    },
    "start-top": { inlineStart: 0, top: 0, width: half.width, height: half.height },
    "start-bottom": {
      inlineStart: 0,
      top: half.height,
      width: half.width,
      height: viewport.height - half.height,
    },
    "end-top": {
      inlineStart: half.width,
      top: 0,
      width: viewport.width - half.width,
      height: half.height,
    },
    "end-bottom": {
      inlineStart: half.width,
      top: half.height,
      width: viewport.width - half.width,
      height: viewport.height - half.height,
    },
    full: { inlineStart: 0, top: 0, width: viewport.width, height: viewport.height },
  };
  return withGeometry(state, id, (window) => ({ ...window, ...geometry[target] }));
}

function withGeometry(
  state: WindowsState,
  id: string,
  change: (window: WindowState) => WindowState,
): WindowsState {
  return {
    ...state,
    windows: state.windows.map((window) => (window.id === id ? change(window) : window)),
  };
}

/**
 * A window that stays reachable.
 *
 * `window-manager`: geometry saved on a 2560px display must not open off-screen
 * on a laptop. Two rules rather than one — the size is capped at the viewport
 * *before* the position is clamped, because clamping a 3000px-wide window into
 * a 1400px viewport by position alone leaves it just as unusable.
 *
 * A margin is kept visible on every edge so a window is always grabbable, which
 * matters most for the title bar: a window whose chrome is off the top cannot
 * be moved back by any means except the keyboard.
 */
const EDGE_MARGIN = 24;

export function clampGeometry(geometry: WindowGeometry, viewport: Viewport): WindowGeometry {
  const width = Math.min(Math.max(geometry.width, MIN_WINDOW_SIZE.width), viewport.width);
  const height = Math.min(Math.max(geometry.height, MIN_WINDOW_SIZE.height), viewport.height);

  // The **far** edge is what has to stay in view, not a sliver of the near one.
  // Clamping to a margin alone passed the skill's review question on a
  // technicality: restoring a layout from a 2560px display put a full-width
  // window at x=1246 on a 1270px screen — on screen by twenty-four pixels,
  // which is off-screen to the person looking at it. Measured, not reasoned.
  //
  // The margin remains as the fallback for a window that somehow will not fit
  // at all: it keeps the title bar grabbable, and the title bar is the only
  // handle a pointer has.
  const maxStart = Math.max(0, Math.min(viewport.width - width, viewport.width - EDGE_MARGIN));
  const maxTop = Math.max(0, Math.min(viewport.height - height, viewport.height - EDGE_MARGIN));

  return {
    width,
    height,
    inlineStart: Math.min(Math.max(geometry.inlineStart, 0), maxStart),
    top: Math.min(Math.max(geometry.top, 0), maxTop),
  };
}

/** Every window brought back inside a viewport that may have changed since. */
export function clampAll(state: WindowsState, viewport: Viewport): WindowsState {
  return {
    ...state,
    windows: state.windows.map((window) => ({ ...window, ...clampGeometry(window, viewport) })),
  };
}

/**
 * Where a new window goes when the caller does not say.
 *
 * Cascaded from the top start corner so a second window does not land exactly
 * on the first — two perfectly stacked windows look like one, and the operator
 * concludes the second never opened.
 */
export function cascadePosition(
  state: WindowsState,
  viewport: Viewport,
): { inlineStart: number; top: number } {
  const step = 28;
  const index = state.windows.length % MAX_WINDOWS;
  const { inlineStart, top } = clampGeometry(
    { inlineStart: 48 + index * step, top: 48 + index * step, width: 480, height: 320 },
    viewport,
  );
  return { inlineStart, top };
}
