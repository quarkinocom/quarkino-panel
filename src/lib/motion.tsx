"use client";

import { LazyMotion, MotionConfig, useDragControls as useDragControlsBase } from "motion/react";
import * as m from "motion/react-m";
import * as React from "react";

/**
 * The one animation engine, and the one place it is configured.
 *
 * **Why there is one at all.** Everything in this repo animated in CSS until
 * now, and that was the right default: `globals.css` carries a single
 * `prefers-reduced-motion` block that collapses every animation and transition,
 * and **nothing has to opt in**. A JavaScript animation writes inline styles
 * frame by frame that the block cannot reach, so the first component to reach
 * for one quietly ends that property for every component after it.
 *
 * It was adopted anyway, deliberately, because a quarter of the component
 * batch being ported animates with it and several of those effects — shared
 * layout, spring physics, drag — have no CSS spelling at all. The decision was
 * to take it **once, centrally**, rather than fifty times in fifty pull
 * requests.
 *
 * **`reducedMotion="user"` is what buys the property back.** Every `m`
 * component under this provider reads the preference itself and animates
 * nothing but opacity when it is set, which is the same guarantee the CSS block
 * gives — no component opts in, and none can forget.
 *
 * **`strict` is the gate.** It makes `motion.div` throw, so the only way to
 * animate is `m.div` from this module. That matters more than it sounds:
 * `motion` pulls the whole feature set into the importing chunk, `m` pulls a
 * few hundred bytes and takes its features from here. Without `strict` the
 * difference is invisible until the bundle gate notices, three components
 * later, and nobody knows which one did it.
 *
 * **`domMax` and not `domAnimation`**, which costs roughly ten kilobytes more
 * and was still the right way round: `domAnimation` silently declines to run
 * layout and drag animations rather than failing, and a worker whose animation
 * simply does not happen has no way to tell that from a mistake of their own.
 *
 * **And it is fetched, not bundled.** A static `features={domMax}` puts the
 * whole engine in the shared chunk, and the shared chunk is in the initial HTML
 * of every route — measured, by serving the build and grepping for it, because
 * the per-route numbers alone said the opposite: they *fell* by 8 KB when it
 * was added, which was Turbopack rechunking around it and would have read as
 * "motion is free". Passing a loader instead leaves a few hundred bytes in the
 * first load and fetches the rest once something on the page actually animates.
 */
const loadFeatures = () => import("motion/react").then((mod) => mod.domMax);

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={loadFeatures} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  );
}

/**
 * The animated element. `m.div`, `m.span`, `m.svg` — the same API as `motion.*`
 * with the features supplied by the provider above rather than by the import.
 *
 * Re-exported from here rather than imported from `motion/react-m` directly so
 * that there is one import path to grep for, and so this doc comment is what a
 * person finds when they follow it. It is a namespace rather than an object:
 * v13 exports the elements at the top level, so `import * as m` is what makes
 * `m.div` read the way every example on the internet writes it.
 */
export { m };

/**
 * For the rare case that has to *ask* rather than be handled: a canvas that
 * paints its own animation, a `setInterval` that advances something.
 * A component using `m` never needs this.
 */
export { useReducedMotion } from "motion/react";

/**
 * A drag the component starts by hand rather than letting the element listen
 * for it.
 *
 * Re-exported here for the reason `m` is: one import path to grep for. It is a
 * hook rather than a component, so it carries none of `m`'s bundle argument —
 * but it is unusable without the `domMax` features this provider loads, and a
 * call site importing it from `motion/react` directly would look like it had
 * opted out of them.
 *
 * `Sheet` is the caller, and the reason it needs *controls* rather than
 * `drag` on its own is that the panel's body scrolls: with the element
 * listening, a pull inside a scrolled body is ambiguous between the two. The
 * grab handle starts the gesture instead, which is what native bottom sheets
 * do and what makes the handle a control rather than a picture of one.
 *
 * **Bound locally rather than re-exported, and that is not a style choice.**
 * Written the way the line above it is —
 * `export { useDragControls } from "motion/react"` — it typechecks, passes
 * every scanner, and then fails in Turbopack with *"Export useDragControls
 * doesn't exist in target module … it is known statically that the requested
 * export doesn't exist"*, on a symbol that is in the package's types, in its
 * ESM entry and in its runtime object. Measured on a cleared `.next` and a
 * restarted server, so it is not a stale graph.
 *
 * Importing the symbol and exporting the binding compiles. Why the two forms
 * differ is Turbopack's business and is not guessed at here; what matters is
 * that the motion package hit something in the same area from the other side
 * and left a note in `dist/es/react.mjs` saying its own `m` and `motion` are
 * local bindings rather than re-exports because of Turbopack. So is this.
 *
 * The failure is worth the paragraph because of *where* it lands: the error
 * names this file and the component that imported from it, and says the export
 * does not exist — which reads as a typo in the call site rather than as a
 * bundler limitation in a re-export nobody would think to suspect.
 */
const useDragControlsBinding = useDragControlsBase;
export { useDragControlsBinding as useDragControls };

export type { Variants, Transition } from "motion/react";
