/**
 * What a scroller a keyboard can reach carries: a tab stop, a role and a name
 *.
 *
 * Earlier work made every scrolling box focusable, because a box that
 * scrolls and cannot be focused is a box whose end a keyboard never sees —
 * axe's `scrollable-region-focusable`. That was half of it. The stop had no
 * role and no name, so a screen reader landed on a `<div>` and said nothing, or
 * read out everything inside it: 884 nodes over 17 entries of
 * `focus-order-semantics`, and the charts and the *More* sheet on the routes.
 *
 * **The role is `region`, and nothing else would do.** The roles axe accepts on
 * a focusable scroller are the landmarks, `dialog`, `alert`, `log`, `status`
 * and `tabpanel` — measured from `valid-scrollable-semantics`, where `group`
 * is absent — and of those only `region` says "a box of content" without
 * claiming to be something it is not. A named `region` is a landmark, which is
 * why the name is required and says **what is being scrolled**: "Users",
 * "Monthly sales", the dialog's content. Two regions with one name on a page
 * is `landmark-unique`, so a name is the thing's own, never a generic
 * "Scrollable area" repeated down the page.
 *
 * `LogTail` is the exception that proves the list: its box is `role="log"`,
 * which is both a live region and a valid scroller, so it needs nothing here.
 */
export function scrollRegion(name: string) {
  return { tabIndex: 0, role: "region", "aria-label": name } as const;
}

/**
 * The same, for a box that only scrolls some of the time — a body that owns
 * its overflow only when asked to, a list that only virtualises past a count.
 * A box that does not scroll is not a stop, and not a landmark either.
 */
export function scrollRegionWhen(scrolls: boolean, name: string) {
  return scrolls ? scrollRegion(name) : {};
}
