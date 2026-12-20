/**
 * The not-found page's "404", drawn inline in the panel's own accent.
 *
 * It was two files, `404.svg` and `404-dark.svg`, each one drawing in a
 * fixed hex — `brand-500` and `brand-400` — through `next/image` with its
 * default `loading="lazy"`. Three things wrong with that for the one page
 * every fork inherits unchanged:
 *
 * - **It was the page's largest paint, and it was lazy.** Measured on a
 *   throttled phone, LCP landed 404 ms after FCP, waiting on a request the
 *   browser had been told not to hurry.
 * - **The server cannot know which of the two to hurry.** The theme is a
 *   choice stored in the browser, so either both are fetched or the painted
 *   one waits.
 * - **Neither followed a fork's brand.** A hex in a file is a colour the token
 *   layer cannot reach — the `payment-mark` exception is for somebody else's
 *   mark, and this one is ours.
 *
 * The two files were one drawing in two colours, so it is one drawing in
 * `currentColor` now: no request, nothing to prioritise, and the same two
 * colours by token — `primary` in light and `primary-strong` in dark, which
 * resolve to exactly the steps the files had hardcoded.
 */
export function NotFoundArt({ className }: { className?: string }) {
  return (
    <svg
      width="472"
      height="158"
      viewBox="0 0 472 158"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <rect
        x="203.103"
        y="41.7015"
        width="22.1453"
        height="20.7141"
        rx="2.63433"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="0.752667"
      />
      <rect
        x="246.752"
        y="41.7015"
        width="22.1453"
        height="20.7141"
        rx="2.63433"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="0.752667"
      />
      <rect
        x="258.201"
        y="98.2303"
        width="22.1453"
        height="20.7141"
        rx="2.63433"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="0.752667"
      />
      <rect
        x="191.654"
        y="98.2303"
        width="22.1453"
        height="20.7141"
        rx="2.63433"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="0.752667"
      />
      <rect
        x="207.396"
        y="82.847"
        width="57.5655"
        height="20.7141"
        rx="2.63433"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="0.752667"
      />
      <rect
        x="152.769"
        y="15.167"
        width="166.462"
        height="130.311"
        rx="28"
        stroke="currentColor"
        strokeWidth="24"
      />
      <rect
        x="0.0405273"
        y="0.522461"
        width="32.6255"
        height="77.5957"
        rx="6.26271"
        fill="currentColor"
      />
      <rect
        x="0.0405273"
        y="0.522461"
        width="32.6255"
        height="77.5957"
        rx="6.26271"
        stroke="currentColor"
      />
      <rect
        x="75.8726"
        y="3.16748"
        width="32.6255"
        height="154.31"
        rx="6.26271"
        fill="currentColor"
      />
      <rect
        x="75.8726"
        y="3.16748"
        width="32.6255"
        height="154.31"
        rx="6.26271"
        stroke="currentColor"
      />
      <rect
        x="16.7939"
        y="91.3442"
        width="32.6255"
        height="77.5957"
        rx="6.26271"
        transform="rotate(-90 16.7939 91.3442)"
        fill="currentColor"
      />
      <rect
        x="16.7939"
        y="91.3442"
        width="32.6255"
        height="77.5957"
        rx="6.26271"
        transform="rotate(-90 16.7939 91.3442)"
        stroke="currentColor"
      />
      <rect
        x="363.502"
        y="0.522461"
        width="32.6255"
        height="77.5957"
        rx="6.26271"
        fill="currentColor"
      />
      <rect
        x="363.502"
        y="0.522461"
        width="32.6255"
        height="77.5957"
        rx="6.26271"
        stroke="currentColor"
      />
      <rect
        x="439.334"
        y="3.16748"
        width="32.6255"
        height="154.31"
        rx="6.26271"
        fill="currentColor"
      />
      <rect
        x="439.334"
        y="3.16748"
        width="32.6255"
        height="154.31"
        rx="6.26271"
        stroke="currentColor"
      />
      <rect
        x="380.255"
        y="91.3442"
        width="32.6255"
        height="77.5957"
        rx="6.26271"
        transform="rotate(-90 380.255 91.3442)"
        fill="currentColor"
      />
      <rect
        x="380.255"
        y="91.3442"
        width="32.6255"
        height="77.5957"
        rx="6.26271"
        transform="rotate(-90 380.255 91.3442)"
        stroke="currentColor"
      />
    </svg>
  );
}
