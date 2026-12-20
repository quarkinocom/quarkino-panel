import * as React from "react";

/**
 * The container every layered surface renders into — dialogs, menus,
 * popovers, tooltips, toasts, floating windows and the command palette.
 *
 * It exists because rendering a layer in place makes it a child of whatever
 * ancestor happens to have a transform or a filter, and that ancestor creates
 * a stacking context the layer cannot escape. Chasing that with ever-larger
 * numbers is how the inherited modal ended up at `z-modal`.
 *
 * Here rather than beside `PortalRoot`: fourteen primitives read it, and
 * a primitive imports from `ui/`, `lib/` and `hooks/` and nothing composed —
 * `check-primitive-boundary.mjs` holds that. The element itself is mounted
 * once, by the root layout, through `src/components/common/PortalRoot.tsx`.
 */
export const PORTAL_ROOT_ID = "layer-root";

const subscribe = () => () => {};
const getSnapshot = () => document.getElementById(PORTAL_ROOT_ID);
const getServerSnapshot = () => null;

/**
 * The node layered primitives portal into.
 *
 * Read through `useSyncExternalStore` rather than an effect that calls
 * setState: the node never changes, so syncing it into state would be an extra
 * render for no reason — and `senior-frontend` forbids that pattern outright,
 * having already cost this repo an infinite render loop.
 *
 * Returns `null` during server rendering, which is what Radix's `container`
 * prop expects — it falls back to `document.body`.
 */
export function usePortalContainer() {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
