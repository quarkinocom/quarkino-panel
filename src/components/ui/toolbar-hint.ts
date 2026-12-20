/**
 * Where the shared hint sits, and how far the strip inside it has slid.
 *
 * Split out of `toolbar.tsx` for the reason `status-readout-side.ts` and
 * `editor-direction.ts` were: jsdom lays nothing out, so arithmetic left inside
 * a component is arithmetic no test can hold — and this is arithmetic that can
 * be *wrong* in a way that looks fine in English and mirrors badly in Persian.
 *
 * Everything here works in **inline coordinates**: distance from the container's
 * inline-start edge, which is its left in English and its right in Persian. The
 * measurements arriving from the browser are physical, because a viewport is;
 * `inlineStartOf` is the one place the two meet.
 */

/** The physical edges of one element, as `getBoundingClientRect` reports them. */
export interface HintRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface HintMeasurements {
  /** The toolbar row. The hint is positioned against this and clamped inside it. */
  container: HintRect;
  /** The strip holding every label, in order. */
  strip: HintRect;
  /** One per item, in the same order. */
  buttons: HintRect[];
  labels: HintRect[];
}

export interface HintGeometry {
  /** Offset of the hint's inline-start edge from the container's. */
  inlineStart: number;
  /**
   * How far the hint's block-end edge sits above the container's, before the
   * gap is added.
   *
   * Measured against the **button** rather than the row, which is the same
   * number on a single line and the only workable one on two: a toolbar allowed
   * to wrap puts its later controls on a second line, and a hint pinned to the
   * top of the whole block would float far above the control it names.
   */
  blockEnd: number;
  /** How wide the hint is: exactly its label. */
  inlineSize: number;
  /**
   * How far the strip inside the hint has moved, as a **physical** translation
   * in pixels — which is what `translate` takes, in either direction.
   */
  shift: number;
}

/** How far an element's inline-start edge is past a container's. */
export function inlineStartOf(rect: HintRect, container: HintRect, rtl: boolean): number {
  return rtl ? container.right - rect.right : rect.left - container.left;
}

const width = (rect: HintRect) => rect.right - rect.left;

/**
 * Centre the hint on its button, and keep it inside the toolbar.
 *
 * The clamp is the part worth arguing about. Un-clamped, the hint for the first
 * item hangs off the inline-start edge of the toolbar — which looks like a
 * mistake, and, because the hint is absolutely positioned, adds real scrollable
 * overflow to the page. `responsive` is flat that the page body never scrolls
 * sideways, so the hint gives up being centred before it gives up that.
 *
 * A label wider than the whole toolbar is not clamped to fit — it would be
 * clipped to something unreadable. That case belongs to `Hint`, and the
 * catalogue entry says so.
 */
export function hintGeometry(
  measurements: HintMeasurements,
  active: number,
  rtl: boolean,
): HintGeometry | null {
  const { container, strip, buttons, labels } = measurements;
  const button = buttons[active];
  const label = labels[active];
  if (!button || !label) return null;

  const size = width(label);
  const buttonCentre = inlineStartOf(button, container, rtl) + width(button) / 2;
  const room = width(container) - size;

  const wanted = buttonCentre - size / 2;
  const inlineStart = room <= 0 ? 0 : Math.min(Math.max(wanted, 0), room);

  // The strip's inline-start sits at the hint's, so the active label reaches it
  // by moving back its own offset within the strip. Applied as a physical
  // translation, which runs the other way when the inline axis does.
  const withinStrip = inlineStartOf(label, strip, rtl);

  // `|| 0` only to spare the first label a negative zero, which is a real value
  // in JavaScript and reads as a difference nobody made.
  const shift = (rtl ? withinStrip : -withinStrip) || 0;

  return { inlineStart, inlineSize: size, shift, blockEnd: container.bottom - button.top };
}
