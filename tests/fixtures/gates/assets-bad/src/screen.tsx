// One file is named. The other two only look named.
export const face = "/images/people/face-01.jpg";
// A template whose fixed head is `/` builds any path at all, so it proves
// nothing about `stale.jpg`.
export const anything = (segments: string[]) => `/${segments.join("/")}`;
