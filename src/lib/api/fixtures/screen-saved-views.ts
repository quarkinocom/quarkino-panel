import {
  createSavedView,
  deleteSavedView,
  listSavedViews,
  makeSavedViewDefault,
  updateSavedView,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type View = Answer<"listSavedViews">["views"][number];

const STAMP = "2026-11-02T09:00:00.000Z";

/** No view is the default here: a list opens on every row, as the screens' tests expect. */
const seed = (): View[] => [
  {
    id: "svw_admins",
    resource: "users",
    name: "Admins",
    query: { filters: { role: "ADMIN" }, pageSize: 25 },
    scope: "ALL",
    isDefault: false,
    mine: false,
    createdAt: STAMP,
    updatedAt: STAMP,
  },
  {
    id: "svw_customers",
    resource: "users",
    name: "My customers",
    query: { filters: { role: "CUSTOMER" }, sort: "-createdAt" },
    scope: "PRIVATE",
    isDefault: false,
    mine: true,
    createdAt: STAMP,
    updatedAt: STAMP,
  },
  {
    id: "svw_drafts",
    resource: "entries",
    name: "Spring drafts",
    query: { filters: { status: "DRAFT" } },
    scope: "ALL",
    isDefault: false,
    mine: false,
    createdAt: STAMP,
    updatedAt: STAMP,
  },
];

/**
 * What `withCounts` adds: a number for a view its list counted, and null for
 * one the server could not count, which is not the same as none.
 */
const COUNTS: Readonly<Record<string, number | null>> = {
  svw_admins: 2,
  svw_customers: null,
  svw_drafts: 3,
};

/** As core checks a view's named query on save: `sort` is the list's own string. */
const misshapen = (query: unknown) => {
  const sort = (query as { sort?: unknown } | null)?.sort;
  return sort !== undefined && typeof sort !== "string"
    ? {
        ok: false,
        status: 422,
        body: {
          error: {
            code: "VALIDATION_ERROR",
            key: "saved_view.sort_invalid",
            message: "This sort cannot be saved.",
            details: { fields: { "query.sort": "This sort cannot be saved." } },
          },
        },
      }
    : null;
};

const missing = () => refuse(404, "NOT_FOUND", "admin.saved_view_not_found", "No such view.");

/** Saved views, kept per list; a name is the operator's own once per list. */
export function savedViewAnswers(): FixtureAnswer[] {
  const views = seed();
  const find = (id: string | undefined) => views.find((view) => view.id === id);
  let next = 1;
  return [
    [
      listSavedViews,
      (request) =>
        paged(
          "views",
          views
            .filter((view) => view.resource === request.query.resource)
            .map((view) =>
              request.query.withCounts === "true"
                ? { ...view, count: COUNTS[view.id] ?? null }
                : view,
            ),
          request,
        ),
    ],
    [
      createSavedView,
      ({ body }) => {
        const refused = misshapen(body.query);
        if (refused) return refused;
        const name = String(body.name ?? "").trim();
        const resource = String(body.resource ?? "");
        if (views.some((view) => view.resource === resource && view.name === name && view.mine)) {
          return refuse(
            409,
            "CONFLICT",
            "admin.a_saved_view_with_that_name",
            "You already have a view with that name.",
          );
        }
        const view: View = {
          id: `svw_new_${next++}`,
          resource,
          name,
          query: body.query ?? {},
          scope: (body.scope as View["scope"] | undefined) ?? "PRIVATE",
          isDefault: false,
          mine: true,
          createdAt: STAMP,
          updatedAt: STAMP,
        };
        views.push(view);
        return ok(view, 201);
      },
    ],
    [
      updateSavedView,
      ({ params, body }) => {
        const view = find(params.id);
        if (!view) return missing();
        const refused = misshapen(body.query);
        if (refused) return refused;
        Object.assign(view, {
          ...(body.name !== undefined ? { name: String(body.name) } : {}),
          ...(body.query !== undefined ? { query: body.query } : {}),
          ...(body.scope !== undefined ? { scope: body.scope } : {}),
        });
        return ok(view);
      },
    ],
    [
      deleteSavedView,
      ({ params }) => {
        const at = views.findIndex((view) => view.id === params.id);
        if (at < 0) return missing();
        views.splice(at, 1);
        return ok(null, 204);
      },
    ],
    [
      makeSavedViewDefault,
      ({ params }) => {
        const view = find(params.id);
        if (!view) return missing();
        for (const other of views) if (other.resource === view.resource) other.isDefault = false;
        view.isDefault = true;
        return ok(view);
      },
    ],
  ];
}
