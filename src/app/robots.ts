import type { MetadataRoute } from "next";

/**
 * The crawl rules. Deliberately permissive for pages, because the
 * refusal is the `X-Robots-Tag: noindex, nofollow` header every response
 * carries, and a crawler forbidden to fetch a page never reads it. A page that
 * is disallowed here and linked from somewhere else can be indexed as a bare
 * URL, which is the outcome this is meant to prevent. `src/config/indexing.ts`
 * has the whole argument.
 *
 * `/api/` is the one path disallowed: it answers JSON to a signed-in browser,
 * so a crawler fetching it learns nothing and costs the server a request.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
  };
}
