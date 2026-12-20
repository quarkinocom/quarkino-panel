/**
 * The one shape the rule is wrong about, excused in writing.
 *
 * A raw element that is `aria-hidden` and out of the tab order is not a
 * control — it is a mechanism, and a browser will not open a file picker from
 * anything else. `MediaField` is the real instance.
 */
export function HiddenMechanism() {
  return (
    <div>
      {/* form-primitive-escape: not a control — a hidden mechanism a browser
          will only open a file picker from, driven by the button beside it. */}
      <input
        type="file"
        aria-hidden="true"
        tabIndex={-1}
        multiple
        accept="image/png,image/jpeg,image/webp,image/avif,application/pdf,text/csv"
        className="sr-only"
      />
    </div>
  );
}
