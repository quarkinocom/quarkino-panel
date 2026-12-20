/**
 * Every way a corner can leave the language.
 *
 * The bare one is the sharpest: it is the only radius utility that compiles to
 * a literal rather than to a token, so it reads as correct and does not follow
 * a fork's change to the scale.
 */
export function Retired({ label }: { label: string }) {
  return (
    <div className="rounded-2xl p-3">
      <span className="rounded px-1">{label}</span>
      <button className="rounded-md px-3">ok</button>
      <div className="rounded-3xl" />
      <div className="rounded-t-lg" />
      <div className="rounded-[10px]" />
      {/* An icon button drawn as a circle. This is the one the blanket
          exemption covered for 1,568 elements, including four in the header
          beside buttons that were already 6px. */}
      <button className="flex size-11 items-center justify-center rounded-full">x</button>
    </div>
  );
}
