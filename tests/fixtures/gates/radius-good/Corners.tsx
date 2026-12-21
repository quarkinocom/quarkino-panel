/**
 * The roles, every side variant, and the two shapes that are off the scale
 * on purpose.
 *
 * The prose is part of the fixture: a sentence naming `rounded-lg` or
 * `rounded-2xl` must not be a finding, because a rule that flags its own
 * explanation is a rule people delete the explanation from.
 */
export function Corners({ label }: { label: string }) {
  // A retired name inside a comment: rounded-lg, rounded-3xl, rounded-md.
  const value = 1.25;
  const rounded = Math.round(value);
  return (
    <div className="rounded-surface p-3">
      <span className="rounded-mark px-1">{label}</span>
      <button className="rounded-control px-3">{rounded}</button>
      <div className="rounded-panel first:rounded-t-control last:rounded-b-control" />
      <div className="rounded-s-surface rounded-e-mark" />
      <div className="rounded-dialog rounded-t-sheet" />
      <span className="rounded-chip rounded-s-item" />
      {/* A circle, and this file is in PILLS with a reason — which is the only
          way one is legal now. */}
      <div className="size-8 rounded-full" />
      <div className="rounded-none" />
      <div className="overflow-hidden rounded-[inherit]" />
      <p>{`${rounded} of them`}</p>
    </div>
  );
}
