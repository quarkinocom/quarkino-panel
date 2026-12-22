/**
 * The vendored OpenAPI spec, read as data.
 *
 * A contract test that hand-lists what a spec contains is a list somebody
 * typed once. It is right on the day it is written and nothing connects it to
 * the file it claims to describe — so when a spec is regenerated it keeps
 * passing while describing the previous version.
 *
 * Everything here **classifies**. That is what makes the enumeration a test
 * rather than a tautology: a shape the code handles gets a name, and anything
 * else classifies as `unknown`, which a test can assert there are none of.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { repoRoot } from "./files.ts";

export type Backend = "quarkino";

interface OpenApiParameter {
  name?: unknown;
  in?: unknown;
  schema?: { maximum?: unknown } | null;
}

interface OpenApiOperation {
  parameters?: OpenApiParameter[];
  responses?: Record<string, unknown>;
}

type OpenApiSpec = {
  paths: Record<string, Record<string, OpenApiOperation>>;
  components?: { schemas?: Record<string, unknown>; responses?: Record<string, unknown> };
};

const SPEC_FILES: Record<Backend, string> = {
  quarkino: "src/lib/api/specs/quarkino.openapi.json",
};

const cache = new Map<Backend, OpenApiSpec>();

export function loadSpec(backend: Backend): OpenApiSpec {
  const cached = cache.get(backend);
  if (cached) return cached;
  const spec = JSON.parse(readFileSync(join(repoRoot, SPEC_FILES[backend]), "utf8")) as OpenApiSpec;
  cache.set(backend, spec);
  return spec;
}

/** Names a spec may use for "which page". */
const PAGE_PARAMS = ["page", "offset", "cursor", "after"];
/** Names a spec may use for "how many". */
const SIZE_PARAMS = ["limit", "perPage", "pageSize", "per_page", "size", "count"];

/**
 * What a paginated endpoint looks like, classified.
 *
 * `capped` is the one that is not a dialect. An endpoint taking `limit` and no
 * page parameter is not paginated at all — it answers with the first N and
 * there is no second page to ask for. Renaming it into one of the real
 * dialects sends a parameter the endpoint does not document and gets the first
 * page back again, which is a table that pages forever through the same rows.
 */
export type PaginationShape =
  "page-limit" | "page-per-page" | "page-size" | "limit-offset" | "cursor" | "capped" | "unknown";

export interface PaginatedEndpoint {
  backend: Backend;
  path: string;
  shape: PaginationShape;
  /** The query parameter names that produced the classification. */
  params: string[];
  /** A documented ceiling on the page size, where the spec states one. */
  maxSize?: number;
}

/**
 * Classify a set of query parameter names.
 *
 * Exported so a test can prove the classifier notices a shape that is not in
 * the spec today. A suite driven by a spec, asserting against the same
 * spec, would otherwise be unfalsifiable: it passes because the two halves
 * agree, not because anything is right.
 */
export function classifyPagination(params: Iterable<string>): PaginationShape {
  return classify(new Set(params));
}

function classify(params: Set<string>): PaginationShape {
  const hasPage = params.has("page");

  // Offset first, and deliberately ahead of `page`: an endpoint that documents
  // `limit`, `offset` *and* `page`, read as page-based, would be sent a page
  // number while it pages by offset — leaving the offset at zero and the table
  // on its first page forever.
  if (params.has("offset")) return "limit-offset";
  if (hasPage && params.has("limit")) return "page-limit";
  if (hasPage && params.has("perPage")) return "page-per-page";
  if (hasPage && params.has("pageSize")) return "page-size";

  if (params.has("cursor") && params.has("limit")) return "cursor";

  /**
   * `capped` requires **no way of asking for a later page at all**.
   *
   * The first version tested only for the absence of `page`, so a cursor
   * endpoint — `cursor` + `limit` — classified as capped. That is the same
   * defect the capped dialect exists to prevent, reintroduced one level up:
   * the adapter would send the limit, never the cursor, and answer with the
   * first page every time. Found by testing the classifier on a shape the
   * spec does not contain yet, which is the only place it could have been found.
   */
  const anyPageParam = PAGE_PARAMS.some((name) => params.has(name));
  if (!anyPageParam && SIZE_PARAMS.some((name) => params.has(name))) return "capped";

  return "unknown";
}

/**
 * GETs that take a paging parameter and are not lists a screen can page.
 *
 * Named one by one, so that a new endpoint of an unknown shape still fails the
 * suite rather than joining a pattern. A test asserts each is still in the spec.
 */
export const NOT_LISTS: Readonly<Record<string, string>> = {
  "/realtime/sse": "a stream; its cursor resumes a connection",
  "/realtime/topics/{topic}/events": "a replay of a stream's log, read by the realtime client",
  "/seo/sitemap": "the storefront's sitemap, whose page size the server fixes",
};

/** Every GET that takes a pagination parameter, from the spec. */
export function paginatedEndpoints(): PaginatedEndpoint[] {
  const found: PaginatedEndpoint[] = [];

  for (const backend of Object.keys(SPEC_FILES) as Backend[]) {
    for (const [path, operations] of Object.entries(loadSpec(backend).paths)) {
      const operation = operations.get;
      if (!operation || path in NOT_LISTS) continue;

      const query = new Set<string>();
      let maxSize: number | undefined;
      for (const parameter of operation.parameters ?? []) {
        if (parameter.in !== "query" || typeof parameter.name !== "string") continue;
        query.add(parameter.name);
        const maximum = parameter.schema?.maximum;
        if (SIZE_PARAMS.includes(parameter.name) && typeof maximum === "number") maxSize = maximum;
      }

      const relevant = [...query].filter(
        (name) => PAGE_PARAMS.includes(name) || SIZE_PARAMS.includes(name),
      );
      if (relevant.length === 0) continue;

      found.push({
        backend,
        path,
        shape: classify(query),
        params: relevant.sort(),
        ...(maxSize === undefined ? {} : { maxSize }),
      });
    }
  }

  return found;
}

/** Every status code the spec documents, across every operation. */
export function documentedStatuses(backend: Backend): number[] {
  const codes = new Set<number>();
  for (const operations of Object.values(loadSpec(backend).paths)) {
    for (const operation of Object.values(operations)) {
      for (const code of Object.keys(operation?.responses ?? {})) {
        const status = Number(code);
        if (Number.isFinite(status)) codes.add(status);
      }
    }
  }
  return [...codes].sort((a, b) => a - b);
}

/** The failures an adapter has to turn into an `AppError`. */
export function documentedFailureStatuses(backend: Backend): number[] {
  return documentedStatuses(backend).filter((status) => status >= 400);
}
