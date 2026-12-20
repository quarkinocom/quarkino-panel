/**
 * Enough colour arithmetic to *measure* a derived token rather than assume it.
 *
 * The runtime branding path used to derive `--app-primary-subtle` with a
 * `color-mix()` and stop there, which works because a 12% tint of anything is
 * a pale fill. A readable **text** step cannot be assumed the same way: the
 * same fixed mix that makes a navy legible on a dark panel leaves a
 * yellow-green invisible on a light one, and the two fail in opposite
 * directions. So the mix is searched for and checked, here, on the server,
 * with the configured colour in hand.
 *
 * WCAG 2.1's own formulae, kept small deliberately — this is not a colour
 * library, it is the four operations the derivation needs.
 */

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** `#rgb`, `#rrggbb`, `#rrggbbaa` — the three shapes `parseColor` admits. */
export function parseHex(value: string): Rgba | null {
  const hex = value.trim().replace(/^#/, "");
  const expand = hex.length === 3 ? [...hex].map((char) => char + char).join("") : hex;
  if (!/^(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(expand)) return null;
  const byte = (at: number) => parseInt(expand.slice(at, at + 2), 16);
  return {
    r: byte(0),
    g: byte(2),
    b: byte(4),
    a: expand.length === 8 ? byte(6) / 255 : 1,
  };
}

export function toHex({ r, g, b }: Rgba): string {
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

/** `color-mix(in srgb, over p%, under)`, computed rather than emitted. */
export function mix(over: Rgba, under: Rgba, ratio: number): Rgba {
  const channel = (a: number, b: number) => Math.round(a * ratio + b * (1 - ratio));
  return {
    r: channel(over.r, under.r),
    g: channel(over.g, under.g),
    b: channel(over.b, under.b),
    a: 1,
  };
}

/** Paint a translucent colour onto an opaque one, the way a browser would. */
export function composite(over: Rgba, under: Rgba): Rgba {
  return mix({ ...over, a: 1 }, under, over.a);
}

function relativeLuminance({ r, g, b }: Rgba): number {
  const channel = (value: number) => {
    const scaled = value / 255;
    return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG 2.1 contrast ratio, with the foreground composited onto its ground. */
export function contrastRatio(foreground: Rgba, background: Rgba): number {
  const front = relativeLuminance(composite(foreground, background));
  const back = relativeLuminance(background);
  const [lighter, darker] = front > back ? [front, back] : [back, front];
  return (lighter + 0.05) / (darker + 0.05);
}

/** AA for normal text. The bar the accent-as-text step has to clear. */
export const AA_NORMAL_TEXT = 4.5;

/**
 * The smallest shift of `colour` towards `towards` that is readable on every
 * ground given.
 *
 * Smallest, because every step taken is brand hue given away: a fork that
 * configures navy should get navy back in light, where navy is already
 * readable, rather than a darkened navy that is merely *more* readable. The
 * search starts at no shift at all for exactly that reason.
 *
 * Returns `null` when even a full shift — pure black or pure white — cannot
 * clear the bar. That cannot happen against these grounds, and the caller
 * still has to say what it does about it, because a derivation that silently
 * returns something unreadable is worse than one that admits it failed.
 */
export function readableStep(
  colour: Rgba,
  towards: Rgba,
  grounds: Rgba[],
  options: { step?: number } = {},
): Rgba | null {
  return (
    shiftUntil(
      colour,
      towards,
      (candidate) => grounds.every((ground) => contrastRatio(candidate, ground) >= AA_NORMAL_TEXT),
      options,
    )?.colour ?? null
  );
}

/**
 * The search underneath `readableStep`, with the test handed in.
 *
 * Split out because the *fill* side of the same question is not the text side
 * with a different threshold. A readable ink is one condition against several
 * grounds; a usable hover fill is two conditions against one ink — it has to
 * carry the ink, and it has to be far enough from the resting fill to read as
 * a state at all. Writing that as a second loop would have been a second place
 * for the step size and the clamp to disagree.
 *
 * Smallest shift first, and the search starts at **no shift at all**: every
 * step taken is brand hue given away, which is the argument `readableStep`
 * already makes and the reason neither of these is a fixed mix.
 *
 * The shift comes back with the colour so a caller searching in **both**
 * directions can keep the smaller move rather than whichever it happened to
 * try first. That is not a refinement: for a yellow brand the lighter
 * direction only satisfies a hover separation at pure white, and taking it
 * would have handed a fork a button that loses its brand entirely under the
 * pointer, where the darker direction gets there in three steps.
 */
export function shiftUntil(
  colour: Rgba,
  towards: Rgba,
  accepts: (candidate: Rgba) => boolean,
  { step = 0.05 } = {},
): { colour: Rgba; shift: number } | null {
  for (let shift = 0; shift <= 1.0001; shift += step) {
    const candidate = mix(colour, towards, 1 - Math.min(shift, 1));
    if (accepts(candidate)) return { colour: candidate, shift: Math.min(shift, 1) };
  }
  return null;
}
