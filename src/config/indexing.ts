/**
 * Which of this panel's routes a search engine may index. **The fork's edit
 * surface for crawlers**.
 *
 * None, in the base. An admin panel has no business in a search index: its
 * sign-in page is public, it is branded with the customer's name at runtime,
 * and an indexed one is a map of who runs which product where. So every
 * response carries `X-Robots-Tag: noindex, nofollow` (`next.config.ts`).
 *
 * A fork with a page that should be found (a public status page, a landing
 * page) lists it here, as a `next.config.ts` header `source` pattern
 * (`"/status"`, `"/docs/:path*"`), and that route's header becomes `all`.
 * Listing the sign-in page is almost always the wrong answer.
 *
 * **Why a header and not `Disallow` in `robots.txt`.** `robots.txt` only asks
 * a crawler not to fetch; a URL it has been told about elsewhere can still be
 * indexed, bare, from the link alone. `noindex` is what keeps a page out, and a
 * crawler can only read it by fetching the page. So `src/app/robots.ts` allows
 * the pages and this header refuses them, and the two must not be swapped.
 */
export const indexableRoutes: readonly string[] = [];
