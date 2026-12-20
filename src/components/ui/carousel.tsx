"use client";

import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  activeSlide,
  scrollDelta,
  stepIndex,
  type SlideBox,
} from "@/components/ui/carousel-scroll";
import { scrollRegion } from "@/components/ui/scroll-region";
import { cn } from "@/lib/cn";

/**
 * Where a slide sits in the deck, handed down by `Carousel` rather than
 * counted by the caller.
 *
 * A slide that labelled itself would need the caller to pass an index and a
 * total to every one of them, and the first thing a caller does with two
 * numbers it has to keep in step is get them out of step. The provider costs
 * no DOM.
 */
interface SlidePosition {
  index: number;
  count: number;
}

const SlidePositionContext = React.createContext<SlidePosition | null>(null);

/** The three treatments — which is to say, the three ways of saying where you are. */
export type CarouselIndicator = "none" | "count" | "dots";

export interface CarouselProps extends React.ComponentPropsWithoutRef<"div"> {
  /**
   * What this deck is, in words, already translated. Required: a carousel with
   * no name announces as "group" and tells nobody what they have landed in.
   */
  label: string;
  /** Which of the three treatments says where you are. Default: `none`. */
  indicator?: CarouselIndicator;
}

/**
 * A strip of same-shaped peers, one in view at a time, with controls for
 * stepping between them.
 *
 * ```tsx
 * <Carousel label={t("screenshots")} indicator="dots">
 *   {shots.map((shot) => (
 *     <CarouselSlide key={shot.id}>
 *       <AspectRatio ratio="16:9" className="rounded-control">
 *         <Image src={shot.src} alt={shot.alt} fill className="object-cover" />
 *       </AspectRatio>
 *     </CarouselSlide>
 *   ))}
 * </Carousel>
 * ```
 *
 * **The scrolling is the platform's.** CSS scroll-snap over a native scroll
 * container, which is where touch swiping, fling momentum, keyboard scrolling
 * and — the one that matters most here — right-to-left come from. There is no
 * key handler in this file, because arrow keys, Home and End already scroll a
 * focusable scroll region and a hand-rolled equivalent could only be worse.
 * The engine shadcn's carousel is built on would have taken all of that over;
 * `ScrollArea`'s own entry already says that native scrolling is the safest
 * scrolling.
 *
 * **There is no autoplay and no loop, and both are decisions.** Autoplay moves
 * the screen under an operator who is reading it. A loop makes "3 of 5" a
 * claim that is not true and removes the one cue that says you have seen
 * everything; the arrows disable at the ends instead, which is an affordance
 * rather than a dead end.
 *
 * **Fewer than two slides means no controls at all.** Arrows and dots that
 * cannot move anywhere are chrome promising navigation that does not exist —
 * and `0 / 0` is worse still. An empty deck is not this component's empty
 * state either: a gallery with nothing in it is `EmptyState`, which carries the
 * action that would fill it.
 */
export const Carousel = React.forwardRef<HTMLDivElement, CarouselProps>(function Carousel(
  { label, indicator = "none", className, children, ...props },
  ref,
) {
  const t = useTranslations("carousel");
  const trackRef = React.useRef<HTMLDivElement>(null);

  const slides = React.useMemo(
    () => React.Children.toArray(children).filter(React.isValidElement),
    [children],
  );
  const count = slides.length;

  // One stable object per slide, so a scroll — which re-renders this component
  // several times a second — does not re-render every slide with it through a
  // context value that was rebuilt for no reason.
  const positions = React.useMemo(
    () => Array.from({ length: count }, (_, index): SlidePosition => ({ index, count })),
    [count],
  );

  const [current, setCurrent] = React.useState(0);

  React.useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const read = () => {
      const viewport = track.getBoundingClientRect();
      const boxes = Array.from(track.children, (slide): SlideBox => slide.getBoundingClientRect());
      const index = activeSlide(boxes, viewport);
      // `-1` means no slides. Left alone rather than coerced to 0, so the
      // reported position never disagrees with `activeSlide`.
      if (index >= 0) setCurrent(index);
    };

    read();
    // Passive, and unthrottled: the handler only reads geometry the browser has
    // just finished laying out, and `setCurrent` with an unchanged number is a
    // render React bails out of.
    track.addEventListener("scroll", read, { passive: true });

    // A resize changes which slide is in view with nothing having scrolled —
    // the catalogue's three-column grid becoming one column is exactly that,
    // and so is a phone turning sideways.
    const observer = new ResizeObserver(read);
    observer.observe(track);

    return () => {
      track.removeEventListener("scroll", read);
      observer.disconnect();
    };
    // `count` rather than the slides themselves: the listener reads the DOM
    // each time it fires, so it only needs re-attaching when the deck changes
    // size. The three snippets this was ported from subscribed and never
    // unsubscribed at all.
  }, [count]);

  const goTo = React.useCallback((index: number) => {
    const track = trackRef.current;
    const slide = track?.children[index];
    if (!track || !slide) return;

    // Asked of the resolved style rather than of a locale, because the
    // catalogue sets `dir` on a preview frame and the app sets it on the
    // document — this reads whichever one actually applies here.
    const rtl = getComputedStyle(track).direction === "rtl";

    // No `behavior`, on purpose. Omitted, it defaults to `auto`, which means
    // "follow the element's own `scroll-behavior`" — so `scroll-smooth` below
    // decides, and the global `prefers-reduced-motion` block in `globals.css`
    // overrides that without this component opting into anything.
    track.scrollBy({
      left: scrollDelta(slide.getBoundingClientRect(), track.getBoundingClientRect(), rtl),
    });
  }, []);

  const previous = stepIndex(current, -1, count);
  const next = stepIndex(current, 1, count);

  return (
    <div
      ref={ref}
      // The carousel is the whole thing, controls included: a screen reader
      // entering it should hear what the deck is *before* it meets a button
      // called "next". `group` rather than `region`, which would add a landmark
      // to every gallery on the page.
      role="group"
      aria-roledescription={t("carousel")}
      aria-label={label}
      {...props}
      className={cn("flex w-full min-w-0 flex-col gap-3", className)}
    >
      <div
        ref={trackRef}
        // Focusable, and that is the whole keyboard story. A scroll region a
        // keyboard cannot reach is content a keyboard cannot read, and once it
        // is reachable the arrow keys are the browser's job.
        //
        // It was deliberately unnamed, on the argument that focus entering it
        // announces the group above. It announced nothing: a `<div>` with a
        // tab stop and no role is what was found in seventeen components.
        // The only role a focusable scroller can honestly take is `region`,
        // so this is the one landmark a carousel adds — named for its deck,
        // so two galleries on a page are two different landmarks.
        {...scrollRegion(t("slides", { label }))}
        className={cn(
          "flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth",
          // The scrollbar is off because the controls below are the affordance
          // — they say where you are *and* move you, which a bar does not — and
          // because a bar that is an overlay on one platform and a permanent
          // 15px band on another makes the same component two different heights.
          "no-scrollbar",
          "focus-visible:outline-ring rounded-control focus-visible:outline-2 focus-visible:outline-offset-2",
        )}
      >
        {slides.map((slide, index) => (
          // `positions` is built from this render's `count`, so every slide has
          // one; `null` is the context's own "outside a carousel" and is never
          // what a slide here receives.
          <SlidePositionContext.Provider key={slide.key ?? index} value={positions[index] ?? null}>
            {slide}
          </SlidePositionContext.Provider>
        ))}
      </div>

      {count > 1 ? (
        <div className="flex items-center justify-between gap-2">
          <Step
            label={t("previous")}
            back
            disabled={previous === current}
            onClick={() => goTo(previous)}
          />

          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-1">
            {indicator === "dots"
              ? slides.map((slide, index) => (
                  <Dot
                    key={slide.key ?? index}
                    label={t("go-to", { index: index + 1 })}
                    active={index === current}
                    onClick={() => goTo(index)}
                  />
                ))
              : null}

            {/* One element and one string in all three treatments: visible
                where the treatment is the count, announced either way. A
                keyboard or screen-reader user who pressed "next" needs telling
                that something moved, and nothing else on screen says so. */}
            <p
              role="status"
              className={cn(
                "text-theme-xs text-foreground-muted tabular-nums",
                indicator !== "count" && "sr-only",
              )}
            >
              {t("position", { index: current + 1, count })}
            </p>
          </div>

          <Step label={t("next")} disabled={next === current} onClick={() => goTo(next)} />
        </div>
      ) : null}
    </div>
  );
});

/**
 * One step, in whichever direction.
 *
 * `Button` rather than a square of its own: the focus ring, the disabled
 * treatment and the surface are already decided there, and `component-standards`
 * is explicit that feature UI is composed from primitives rather than forked
 * from them.
 *
 * The size is 36px drawn and 44px where a finger is doing the pointing —
 * `responsive`'s number. In CSS rather than through `useMediaQuery`, which is
 * how `Checkbox` does it: that one has to *render an extra element*, because
 * its drawn box must stay 20px while its target grows. Here the whole button
 * grows, so a variant does it with no hook and no hydration.
 */
function Step({
  label,
  back,
  disabled,
  onClick,
}: {
  label: string;
  back?: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      // `size="icon"` rather than the three classes this used to carry
      //. `size-9 p-0` is what the size *is* now, and the 44px coarse
      // floor comes off `Button`'s base — the same square, expressed once.
      size="icon"
      className="shrink-0"
    >
      <ChevronRight
        aria-hidden="true"
        // Direction-encoding, so it mirrors — `a11y-rtl`'s own example of an
        // icon that must. The pair reads oddly and is right: `cn()` keeps the
        // last class of a group per variant, so `back` ends up pointing at the
        // inline-start edge in both directions.
        className={cn("size-4 rtl:-scale-x-100", back && "-scale-x-100 rtl:scale-x-100")}
      />
    </Button>
  );
}

/**
 * One dot.
 *
 * The target is 24px around an 8px dot, and 44px on a coarse pointer — the dot
 * itself never changes size, because it is a position indicator and a bigger
 * one would read as a different state.
 *
 * The active dot is both a different colour **and** a different width.
 * `a11y-rtl` forbids signalling by colour alone, and this is the cheapest place
 * in the repo to break that rule by accident: the source it came from carried
 * the width change and would have looked identical without it.
 *
 * The idle dot is `foreground-subtle` — the tone `Progress` gives its neutral
 * fill — and not `border-strong`, which is what this had first and which
 * measured **1.7:1** against the page in the dark theme. A dot is a control,
 * so 3:1 is the bar; `foreground-subtle` is 4.7:1 in light and 6.9:1 in dark.
 * The source's own `bg-muted-foreground/30` was fainter still.
 */
function Dot({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={active ? "true" : undefined}
      onClick={onClick}
      // Not a `Button`, and the `pointer-coarse:` stays. What is drawn
      // is a 8px dot; the 24px box around it is already target and not
      // control, and 44 on a finger is that box growing further. A `Button`
      // would bring a ground, a radius and a hover fill to something whose
      // whole design is that it has none.
      className="focus-visible:outline-ring rounded-control group flex size-(--target-min) shrink-0 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:size-(--tap-target)"
    >
      <span
        aria-hidden="true"
        className={cn(
          "h-2 rounded-full transition-all",
          active
            ? "bg-primary w-5"
            : "bg-foreground-subtle group-hover:bg-foreground w-2 group-hover:w-3",
        )}
      />
    </button>
  );
}

/**
 * One slide, which must be a direct child of `Carousel`.
 *
 * Full width by default and it does not shrink, so one slide fills the frame
 * and the rest wait off to the side. A caller wanting two or three at a time
 * overrides the basis — `className="basis-1/2 lg:basis-1/3"` — and the snap
 * points follow, because they are the slides.
 *
 * It is **not** made `inert` while off screen, which is the one thing about
 * this that looks like an oversight and is not. A slide off to the side is
 * reachable by scrolling, and a link inside the third one has to stay
 * tabbable; hiding it would be hiding content that is genuinely there.
 */
export const CarouselSlide = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<"div">
>(function CarouselSlide({ className, ...props }, ref) {
  const t = useTranslations("carousel");
  const position = React.useContext(SlidePositionContext);

  return (
    <div
      ref={ref}
      role="group"
      aria-roledescription={t("slide")}
      // "2 of 3", the same string the status line carries — so a screen reader
      // hears the position in the same words whether it read the slide or the
      // announcement. Absent outside a `Carousel`, rather than guessed at.
      aria-label={
        position ? t("position", { index: position.index + 1, count: position.count }) : undefined
      }
      {...props}
      className={cn("min-w-0 shrink-0 grow-0 basis-full snap-start", className)}
    />
  );
});
