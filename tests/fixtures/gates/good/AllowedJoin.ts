// The same table written the way this base writes one.
//
// Here to prove the scanner did not simply start failing every `.ts` file it
// can now see: `-ms-px` is not `-ml-px` to the margin rule, and `rounded-s-control`
// is not `rounded-l-control` to the radius one, though each pair differs by a letter.
export const CORNERS = { start: "rounded-s-control", end: "rounded-e-control" };
export const COLLAPSE = "-ms-px";
export const EDGE = "border-s";
