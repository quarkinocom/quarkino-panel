/**
 * How much of the header row the close button has already claimed.
 *
 * Split out of `modal.tsx` for the reason `status-readout-side.ts`,
 * `toolbar-hint.ts` and `popover-labelling.ts` were: this is the half that can
 * be *wrong*, and the mistakes are silent. jsdom lays nothing out, so it can
 * never be asked whether a title ended up under the close button — but it can
 * be asked what the answer should have been.
 *
 * The problem is real and this repo already has it written by hand. `Modal`
 * floats its close button over the top inline-end corner, so every call site
 * that renders a heading there pads around it itself: three of the four in
 * `src/demo/` carry a literal `pe-14`, copied between files, and none of them
 * carries a `ps-` to match. That is fine until the heading is centred, at
 * which point padding one side only moves the text off the centre it is
 * supposed to be on — by half the button's width, which is exactly the kind of
 * wrongness nobody reports and everybody sees.
 *
 * Three inputs, and each of them changes the answer:
 *
 * - **Is there a close button at all?** Six of the eight sources ported here
 *   pass `showCloseButton={false}` and dismiss through the footer instead. A
 *   header that reserves space for a button that is not there is a header with
 *   a hole in it.
 * - **Is there a `ModalMedia` above?** Then the button floats over the media
 *   band, not over the header, and the header below is already clear. This is
 *   what the one source with a hero band does, and it is why `ModalMedia`
 *   reports itself upwards rather than being inferred.
 * - **Is the header centred?** A centred title has to be reserved for on
 *   *both* sides or it is not centred any more. A start-aligned one only needs
 *   the inline-end.
 */

export interface ModalHeaderInsetInput {
  /** The dialog is floating a close button over its top inline-end corner. */
  hasCloseButton: boolean;
  /** A `ModalMedia` is rendered above this header, so the button floats there. */
  hasMedia: boolean;
  align: "start" | "center";
}

/**
 * The classes the header takes, or `undefined` when it needs none.
 *
 * Returned as a class string rather than a number so the caller cannot pick a
 * value off Tailwind's scale that emits no CSS at all — `py-1.125` did exactly
 * that in this repo, silently, because the spacing scale takes quarter steps.
 *
 * `pe-`/`ps-` and never `pr-`/`pl-`: the button is on the inline-end, which is
 * the left in a Persian panel.
 */
export function modalHeaderInset({
  hasCloseButton,
  hasMedia,
  align,
}: ModalHeaderInsetInput): string | undefined {
  // Nothing overlaps the header: either there is no button, or it is floating
  // over the media band above instead.
  if (!hasCloseButton || hasMedia) return undefined;

  /*
   * The button is 40px, 44 under a finger, and ends 16px in: 60px at most.
   * These reserve 72, because a heading 4px from the button reads as a mistake.
   *
   * On the inner row only the end side matters; a centred header reserves both
   * or it is not centred.
   */
  return align === "center" ? "px-18 md:px-18" : "pe-18 md:pe-18";
}
