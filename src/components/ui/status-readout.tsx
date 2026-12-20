"use client";

import * as React from "react";

import {
  chooseSide,
  physicalSide,
  READOUT_SIDES,
  type PhysicalSide,
  type SideMeasurements,
  type StatusReadoutSide,
  type StatusReadoutSideProp,
} from "@/components/ui/status-readout-side";
import { StatusToneGlyph, type StatusTone } from "@/components/ui/status-chip";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";

export type { StatusReadoutSide, StatusReadoutSideProp } from "@/components/ui/status-readout-side";

export interface StatusReadoutItem {
  /** Stable across renders; used as the React key, never shown. */
  key: string;
  /** Already translated. The base supplies no words. */
  label: string;
  /** Already translated and already formatted — `src/lib/format.ts` owns both. */
  value: string;
  /**
   * Optional dot beside the value. Uses `StatusChip`'s glyphs, so a failure
   * here is the same shape as a failure in a table cell.
   */
  tone?: StatusTone;
}

export interface StatusReadoutProps extends Omit<
  React.ComponentPropsWithoutRef<"div">,
  "children"
> {
  /** The rows. Label/value pairs, rendered as a description list. */
  items: StatusReadoutItem[];
  /**
   * The trigger's accessible name. Required, with no default, for the reason
   * `StatusChip.tone` is required: a default here is a control that ships
   * unlabelled and passes every check that only counts attributes.
   */
  label: string;
  /**
   * The one fact the closed state carries. It picks the trigger's glyph, so an
   * operator scanning a list reads the state without opening anything.
   */
  tone?: StatusTone;
  /** Replaces the tone glyph in the trigger. */
  icon?: React.ReactNode;
  /** @default "block-start" */
  side?: StatusReadoutSideProp;
}

/**
 * The panel's size at rest, both dimensions, measured rather than assumed.
 *
 * `DataTable` measures its row height for the same reason: the number is a
 * function of the reader's translation, their font and their zoom, and every
 * value written down here would be right for one of those and wrong for the
 * rest. A Persian label wraps where its English original did not.
 *
 * The width is measured too, and that was not the first design. A fixed 200px
 * panel looked correct against three short English rows and clipped the
 * readings off the edge as soon as a label was long — so the stylesheet gives
 * the content a floor and a ceiling, the content sizes itself between them,
 * and what comes back here is what the panel animates to.
 */
function useNaturalSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = React.useState({ inline: 0, block: 0 });

  React.useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      setSize({ inline: element.offsetWidth, block: element.offsetHeight });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return size;
}

/**
 * A status indicator that expands, on hover or focus, into the detail behind it.
 *
 * **What it is not.** `Tooltip` is a hint about a control; `HoverCard` is a
 * preview of a record. This is neither — it is a reading of *one thing's*
 * current state, kept to a glyph until somebody asks. Reach for it where a
 * `StatusChip` would say too little and a panel would say too much.
 *
 * **It does not portal**, and that is the trade rather than an omission. The
 * expansion is a single blurred layer in which the trigger and the panel melt
 * into one another, and that only happens while both are children of one
 * filtered element — a portal puts the panel in `#layer-root` and the effect
 * disappears. So the panel is clipped by an ancestor that hides its overflow,
 * which is what `whenNotToUse` in the catalogue says out loud.
 *
 * **All of the motion is CSS**, in `globals.css` beside the collapse keyframes.
 * The source animated it in JavaScript, and a JavaScript animation writes
 * inline styles that the one global `prefers-reduced-motion` block cannot
 * reach — every animated component would have had to remember to opt in, and
 * the property worth keeping is that none of them has to.
 */
export const StatusReadout = React.forwardRef<HTMLDivElement, StatusReadoutProps>(
  function StatusReadout(
    { items, label, tone = "neutral", icon, side = "block-start", className, ...props },
    forwardedRef,
  ) {
    const [open, setOpen] = React.useState(false);
    const [resolved, setResolved] = React.useState<StatusReadoutSide>(
      side === "auto" ? "block-start" : side,
    );

    const wrapperRef = React.useRef<HTMLDivElement>(null);
    const contentRef = React.useRef<HTMLDivElement>(null);
    const natural = useNaturalSize(contentRef);

    const rawId = React.useId();
    // React 19 builds ids out of guillemets, which are legal in an `id` and
    // not in the `url(#…)` that points at the filter. Strip to what both take.
    const id = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
    const panelId = `${id}-panel`;
    const filterId = `${id}-goo`;

    // On a phone there is no hover, and focus only arrives after a tap that
    // usually does something else — the same reasoning `Tooltip` records, and
    // the same answer: on a coarse pointer the trigger toggles.
    const coarse = useMediaQuery("(pointer: coarse)");

    const resolveSide = React.useCallback(() => {
      const element = wrapperRef.current;
      if (!element) return;

      const rect = element.getBoundingClientRect();
      const rtl = getComputedStyle(element).direction === "rtl";

      const physical: Record<PhysicalSide, number> = {
        top: rect.top,
        bottom: window.innerHeight - rect.bottom,
        left: rect.left,
        right: window.innerWidth - rect.right,
      };

      const room = {} as SideMeasurements;
      const needed = {} as SideMeasurements;
      for (const candidate of READOUT_SIDES) {
        const block = candidate.startsWith("block");
        room[candidate] = physical[physicalSide(candidate, rtl)];
        // The panel clears the trigger by the trigger's own size plus the gap,
        // so the trigger's measured box is the allowance — no number here to
        // keep in step with the stylesheet.
        needed[candidate] =
          (block ? natural.block : natural.inline) + (block ? rect.height : rect.width);
      }

      setResolved(chooseSide(side, room, needed));
    }, [natural.block, natural.inline, side]);

    const show = React.useCallback(() => {
      resolveSide();
      setOpen(true);
    }, [resolveSide]);

    // A tap outside closes what a tap opened. Pointer, not click, so it lands
    // before the trigger's own handler can toggle it back open.
    React.useEffect(() => {
      if (!open || !coarse) return;
      const dismiss = (event: PointerEvent) => {
        if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
      };
      document.addEventListener("pointerdown", dismiss);
      return () => document.removeEventListener("pointerdown", dismiss);
    }, [open, coarse]);

    return (
      <div
        {...props}
        ref={mergeRefs(wrapperRef, forwardedRef)}
        className={cn("status-readout", className)}
        data-open={open}
        data-side={resolved}
        style={
          {
            "--readout-width": `${natural.inline}px`,
            "--readout-height": `${natural.block}px`,
            ...props.style,
          } as React.CSSProperties
        }
        onPointerEnter={(event) => {
          props.onPointerEnter?.(event);
          if (event.pointerType !== "touch") show();
        }}
        onPointerLeave={(event) => {
          props.onPointerLeave?.(event);
          if (event.pointerType !== "touch") setOpen(false);
        }}
        onFocus={(event) => {
          props.onFocus?.(event);
          // Not on a phone, where the tap below owns it: a tap raises focus
          // *and* a click, so honouring both opens the panel and shuts it
          // again inside one gesture — which reads as the tap having done
          // nothing at all.
          if (!coarse) show();
        }}
        onBlur={(event) => {
          props.onBlur?.(event);
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}
        onKeyDown={(event) => {
          props.onKeyDown?.(event);
          if (event.key === "Escape" && open) {
            event.stopPropagation();
            setOpen(false);
          }
        }}
      >
        {/*
          A second copy of both shapes, blurred and thresholded, sitting behind
          the real ones. It exists for the bridge — the neck of colour that
          closes over the gap while the panel is pulling away from the trigger —
          and for nothing else. The source filtered the whole component instead,
          which blurred its own label text and its own focus ring.

          `filterUnits="userSpaceOnUse"` because the default region is the
          element's box grown by a tenth, and the panel opens far outside it:
          on the default region the blob is cut off a few pixels from the
          trigger. The box below is generous enough for the widest panel the
          stylesheet draws.
        */}
        <svg aria-hidden className="status-readout-defs" focusable="false">
          <defs>
            <filter
              id={filterId}
              filterUnits="userSpaceOnUse"
              x="-320"
              y="-320"
              width="680"
              height="680"
            >
              <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blurred" />
              {/*
                Alpha × 20 − 7: everything under about a third of an alpha
                falls to nothing and everything over it snaps to solid, so two
                blurred circles that overlap read as one shape with a crisp
                edge. This is the whole effect.
              */}
              <feColorMatrix
                in="blurred"
                mode="matrix"
                values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -7"
              />
            </filter>
          </defs>
        </svg>

        <div aria-hidden className="status-readout-goo" style={{ filter: `url(#${filterId})` }}>
          <span className="status-readout-blob-trigger" />
          <span className="status-readout-blob-panel" />
        </div>

        <button
          type="button"
          className="status-readout-trigger"
          aria-label={label}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => {
            if (!coarse) return;
            if (open) setOpen(false);
            else show();
          }}
        >
          {icon ?? <StatusToneGlyph tone={tone} />}
        </button>

        {/*
          `inert` rather than unmounting: the panel has to be in the document at
          its natural size for the observer above to have anything to measure,
          and it has to stay there for the closing transition to run. `inert`
          takes it out of the accessibility tree and out of the tab order while
          it is clipped, so nothing reads out detail that is not on screen.
        */}
        <div id={panelId} className="status-readout-panel" inert={!open}>
          <div ref={contentRef} className="status-readout-content">
            <dl className="status-readout-list">
              {items.map((item, index) => (
                <div
                  key={item.key}
                  className="status-readout-row"
                  style={{ "--row": index } as React.CSSProperties}
                >
                  <dt className="status-readout-label">{item.label}</dt>
                  <dd className="status-readout-value">
                    {item.tone ? <StatusToneGlyph tone={item.tone} /> : null}
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    );
  },
);

function mergeRefs<T>(...refs: React.Ref<T>[]) {
  return (value: T) => {
    for (const ref of refs) {
      if (typeof ref === "function") ref(value);
      else if (ref) (ref as React.RefObject<T | null>).current = value;
    }
  };
}
