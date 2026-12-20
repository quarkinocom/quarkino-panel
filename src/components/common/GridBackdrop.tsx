import { cn } from "@/lib/cn";

/**
 * The quiet grid behind the sign-in brand panel and the not-found page
 *, as a layer the page positions and nothing reads.
 *
 * It was `GridShape`: two `<img>` of the template's `grid-01.svg`, a fixed
 * grey in fourteen gradient strokes that never re-themed, and a `priority`
 * argument about when to download a texture. `bg-grid-pattern` is CSS — its
 * lines are the ink of whatever it sits under, and there is nothing to
 * download. `aria-hidden` and no pointer events, because it is decoration.
 */
export default function GridBackdrop({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("z-below bg-grid-pattern pointer-events-none absolute inset-0", className)}
    />
  );
}
