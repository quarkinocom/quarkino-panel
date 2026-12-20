/**
 * The `X-Robots-Tag` entries for `next.config.ts`'s `headers()`.
 *
 * Every path refused, then each route `src/config/indexing.ts` names allowed.
 * **The order is the mechanism**: when two entries set one key, Next's
 * documented rule is that the later wins. So the allowances come after the
 * refusal, and a test holds that they do.
 */
export const REFUSE_INDEXING = "noindex, nofollow";
export const ALLOW_INDEXING = "all";

export function robotsHeaders(indexableRoutes: readonly string[]) {
  return [
    { source: "/:path*", headers: [{ key: "X-Robots-Tag", value: REFUSE_INDEXING }] },
    ...indexableRoutes.map((source) => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: ALLOW_INDEXING }],
    })),
  ];
}
