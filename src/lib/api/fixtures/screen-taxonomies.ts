import {
  createTaxonomy,
  createTaxonomyTerm,
  deleteTaxonomy,
  deleteTaxonomyTerm,
  getTaxonomy,
  listTaxonomies,
  listTerms,
  reorderTaxonomyTerms,
  setTaxonomyTermTranslation,
  updateTaxonomy,
  updateTaxonomyTerm,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Taxonomy = NonNullable<Answer<"getTaxonomy">["taxonomy"]>;
type Term = Taxonomy["terms"][number];
type Listed = Row<"listTerms", "terms">;

const term = (id: string, name: string, slug: string, children: Term[] = [], more = {}): Term => ({
  id,
  name,
  slug,
  depth: 0,
  isActive: true,
  sortOrder: 0,
  children,
  ...more,
});

const taxonomy = (
  id: string,
  key: string,
  name: string,
  more: Partial<Taxonomy> = {},
): Taxonomy => ({
  id,
  key,
  name,
  description: null,
  hierarchical: true,
  pathPattern: null,
  isActive: true,
  contentTypeKeys: [],
  terms: [],
  createdAt: "2026-01-10T08:00:00.000Z",
  updatedAt: "2026-12-01T08:00:00.000Z",
  ...more,
});

/** As the list and the writes answer it: only one taxonomy read by itself has its terms. */
const bare = ({ terms: _terms, ...rest }: Taxonomy) => rest;

/** Invented: nothing here is anybody's. */
const seed = (): Taxonomy[] => [
  taxonomy("tax_cat", "categories", "Store categories", {
    contentTypeKeys: ["product"],
    pathPattern: "/c/{slug}",
    terms: [
      term("term_home", "Home and kitchen", "home-kitchen", [
        term("term_cook", "Cookware", "cookware", [
          term("term_pans", "Pans", "pans", [], { sortOrder: 0 }),
          term("term_pots", "Pots", "pots", [], { sortOrder: 1 }),
        ]),
        term("term_serve", "Serveware", "serveware", [], { sortOrder: 1 }),
      ]),
      term("term_gift", "Gift boxes", "gift-boxes", [], { sortOrder: 1, isActive: false }),
    ],
  }),
  taxonomy("tax_brand", "brands", "Brands", { hierarchical: false, contentTypeKeys: ["product"] }),
  taxonomy("txn_1", "tags", "Tags", {
    contentTypeKeys: ["product"],
    terms: [
      term("trm_1", "Season", "season", [term("trm_2", "Spring", "spring", [], { depth: 1 })]),
      term("trm_3", "Care", "care", [], { sortOrder: 1 }),
    ],
  }),
  taxonomy("tax_old", "seasons", "Seasons", { isActive: false }),
];

/** Every term, wherever it is. */
const flat = (terms: Term[]): Term[] => terms.flatMap((one) => [one, ...flat(one.children)]);

/** The words of every term and taxonomy that is here from the start, by kind and id. */
export const TAXONOMY_NAMES: Readonly<Record<"taxonomy" | "term", Record<string, string>>> = {
  taxonomy: Object.fromEntries(seed().map(({ id, name }) => [id, name])),
  term: Object.fromEntries(
    seed().flatMap(({ terms }) => flat(terms).map((one) => [one.id, one.name])),
  ),
};

/** The list of every term, as the server flattens it. */
const listed = (
  of: Taxonomy,
  terms = of.terms,
  parentId: string | null = null,
  depth = 0,
): Row<"listTerms", "terms">[] =>
  terms.flatMap((one) => [
    {
      id: one.id,
      name: one.name,
      displayName: one.name,
      slug: one.slug,
      isActive: one.isActive,
      parentId,
      depth,
      taxonomy: { id: of.id, key: of.key, name: of.name, isActive: of.isActive !== false },
    },
    ...listed(of, one.children, one.id, depth + 1),
  ]);

/** Terms by their ids, as an entry's own are answered: whichever vocabulary each is in. */
export const termsById = (ids: readonly string[]): Row<"listTerms", "terms">[] => {
  const every = seed().flatMap((one) => listed(one));
  return ids.flatMap((id) => every.find((one) => one.id === id) ?? []);
};

const rebuild = (terms: Term[], change: (one: Term) => Term | null): Term[] =>
  terms.flatMap((one) => {
    const next = change(one);
    return next ? [{ ...next, children: rebuild(next.children, change) }] : [];
  });

export function taxonomyAnswers(): FixtureAnswer[] {
  let all = seed();
  let made = 0;
  const missing = () =>
    refuse(404, "NOT_FOUND", "taxonomies.not_found", "There is no such taxonomy.");
  const find = (id: string | undefined) => all.find((one) => one.id === id);
  const keep = (next: Taxonomy) => {
    all = all.map((one) => (one.id === next.id ? next : one));
    return next;
  };

  return [
    [
      listTaxonomies,
      (request) =>
        paged(
          "taxonomies",
          all
            .filter(
              ({ hierarchical }) =>
                !request.query.hierarchical || String(hierarchical) === request.query.hierarchical,
            )
            .map(bare),
          request,
        ),
    ],
    [
      listTerms,
      (request) => {
        const { taxonomyId, isActive, ids, q } = request.query;
        const wanted = ids?.split(",");
        return paged(
          "terms",
          all
            .filter(({ id }) => !taxonomyId || id === taxonomyId)
            .flatMap((one) => listed(one))
            .filter(
              (one) =>
                (!isActive || String(one.isActive) === isActive) &&
                (!wanted || wanted.includes(one.id)) &&
                (!q || one.name.toLowerCase().includes(q.toLowerCase())),
            ),
          request,
        );
      },
    ],
    [
      getTaxonomy,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ taxonomy: found }) : missing();
      },
    ],
    [
      createTaxonomy,
      ({ body }) => {
        if (all.some((one) => one.key === body.key)) {
          return refuse(409, "CONFLICT", "taxonomy.key_exists", "This key is taken.");
        }
        made += 1;
        const created = taxonomy(`tax_new_${made}`, String(body.key), String(body.name), {
          ...(body as Partial<Taxonomy>),
        });
        all = [...all, created];
        return ok({ taxonomy: bare(created) }, 201);
      },
    ],
    [
      updateTaxonomy,
      ({ params, body }) => {
        const found = find(params.id);
        return found
          ? ok({ taxonomy: bare(keep({ ...found, ...(body as Partial<Taxonomy>) })) })
          : missing();
      },
    ],
    [
      deleteTaxonomy,
      ({ params }) => {
        if (!find(params.id)) return missing();
        all = all.filter((one) => one.id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      createTaxonomyTerm,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (flat(found.terms).some((one) => one.slug === body.slug)) {
          return refuse(409, "CONFLICT", "term.slug_exists", "This slug is taken here.");
        }
        made += 1;
        const created = term(`term_new_${made}`, String(body.name), String(body.slug), [], {
          ...body,
          sortOrder: found.terms.length,
        });
        keep({ ...found, terms: [...found.terms, created] });
        return ok({ term: created }, 201);
      },
    ],
    [
      updateTaxonomyTerm,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const target = flat(found.terms).find((one) => one.id === params.termId);
        if (!target) return missing();
        const changed = { ...target, ...(body as Partial<Term>) };
        if ("parentId" in body) {
          const moved = { ...changed, parentId: undefined } as Term;
          const without = rebuild(found.terms, (one) => (one.id === target.id ? null : one));
          const into = (list: Term[]): Term[] =>
            list.map((one) =>
              one.id === body.parentId
                ? { ...one, children: [...one.children, moved] }
                : { ...one, children: into(one.children) },
            );
          keep({ ...found, terms: body.parentId ? into(without) : [...without, moved] });
          return ok({ term: moved });
        }
        keep({
          ...found,
          terms: rebuild(found.terms, (one) => (one.id === target.id ? changed : one)),
        });
        return ok({ term: changed });
      },
    ],
    [
      deleteTaxonomyTerm,
      ({ params }) => {
        const found = find(params.id);
        if (!found || !flat(found.terms).some((one) => one.id === params.termId)) return missing();
        keep({
          ...found,
          terms: rebuild(found.terms, (one) => (one.id === params.termId ? null : one)),
        });
        return ok(null, 204);
      },
    ],
    [
      reorderTaxonomyTerms,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const order = (body.orderedTermIds as string[]) ?? [];
        const sort = (list: Term[]): Term[] =>
          list
            .map((one, index) => ({
              ...one,
              sortOrder: order.includes(one.id) ? order.indexOf(one.id) : index,
            }))
            .sort((a, b) => a.sortOrder - b.sortOrder);
        const parent = body.parentId as string | null | undefined;
        const arranged = parent
          ? rebuild(found.terms, (one) =>
              one.id === parent ? { ...one, children: sort(one.children) } : one,
            )
          : sort(found.terms);
        return ok({ taxonomy: keep({ ...found, terms: arranged }) });
      },
    ],
    [
      setTaxonomyTermTranslation,
      ({ params }) => {
        const found = find(params.id);
        const target = found && flat(found.terms).find((one) => one.id === params.termId);
        return target ? ok({ term: target }) : missing();
      },
    ],
  ];
}
