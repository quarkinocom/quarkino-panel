import {
  captureLayoutTemplate,
  createLayoutTemplate,
  deleteLayoutTemplate,
  getLayoutTemplate,
  listContentTypes,
  listEntries,
  listLayoutTemplates,
  updateLayoutTemplate,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Template = NonNullable<Answer<"getLayoutTemplate">["template"]>;
type Row = Template["rows"][number];

const row = (id: string, shape: Row["shape"], blocks: string[][], sortOrder = 0): Row => ({
  id,
  shape,
  sortOrder,
  depth: 0,
  parentBlockId: null,
  columns: blocks.map((ids, column) => ({
    id: `${id}_c${column}`,
    width: 12,
    sortOrder: column,
    blocks: ids.map((blockTypeId, at) => ({
      id: `${id}_c${column}_b${at}`,
      blockTypeId,
      sortOrder: at,
      data: at === 0 && blockTypeId === "quote" ? { text: "Sample" } : null,
    })),
  })),
});

const template = (
  id: string,
  key: string,
  name: string,
  more: Partial<Template> = {},
): Template => ({
  id,
  key,
  name,
  description: null,
  contentTypeId: null,
  isSeeded: false,
  createdAt: "2026-12-16T10:00:00.000Z",
  updatedAt: "2026-12-16T10:00:00.000Z",
  rows: [],
  ...more,
});

/** Invented: nothing here is anybody's. */
const seed = (): Template[] => [
  template("lt_story", "product-story", "Product story", {
    contentTypeId: "ct_product",
    description: "For a product's page.",
    rows: [row("r1", "12", [["hero"]]), row("r2", "6-6", [["text"], ["gallery", "quote"]], 1)],
  }),
  template("lt_plain", "plain", "Plain page", {
    isSeeded: true,
    rows: [row("r3", "12", [["text"]])],
  }),
];

export function layoutTemplateAnswers(): FixtureAnswer[] {
  let all = seed();
  let made = 0;
  const missing = () =>
    refuse(404, "NOT_FOUND", "layout.template_not_found", "There is no such template.");
  const find = (id: string | undefined) => all.find((one) => one.id === id);
  const keyTaken = () =>
    refuse(409, "CONFLICT", "layout.key_taken", "Another template has this key.");

  return [
    [
      listLayoutTemplates,
      (request) => {
        const { contentTypeId } = request.query;
        return paged(
          "templates",
          all.filter((one) => !contentTypeId || one.contentTypeId === contentTypeId),
          request,
        );
      },
    ],
    [
      getLayoutTemplate,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ template: found }) : missing();
      },
    ],
    [
      createLayoutTemplate,
      ({ body }) => {
        if (all.some((one) => one.key === body.key)) return keyTaken();
        made += 1;
        const sent = (body.rows ?? []) as { shape: Row["shape"] }[];
        const created = template(`lt_new_${made}`, String(body.key), String(body.name), {
          contentTypeId: (body.contentTypeId as string | null | undefined) ?? null,
          description: (body.description as string | null | undefined) ?? null,
          rows: sent.map(({ shape }, index) => row(`rn${made}_${index}`, shape, [[]], index)),
        });
        all = [...all, created];
        return ok({ template: created }, 201);
      },
    ],
    [
      captureLayoutTemplate,
      ({ body }) => {
        if (all.some((one) => one.key === body.key)) return keyTaken();
        made += 1;
        const created = template(`lt_new_${made}`, String(body.key), String(body.name), {
          description: (body.description as string | null | undefined) ?? null,
          rows: [row(`rc${made}`, "12", [["text"]])],
        });
        all = [...all, created];
        return ok({ template: created }, 201);
      },
    ],
    [
      updateLayoutTemplate,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const next = { ...found, ...(body as Partial<Template>) };
        all = all.map((one) => (one.id === next.id ? next : one));
        return ok({ template: next });
      },
    ],
    [
      deleteLayoutTemplate,
      ({ params }) => {
        if (!find(params.id)) return missing();
        all = all.filter((one) => one.id !== params.id);
        return ok({ deleted: true });
      },
    ],
    [
      listContentTypes,
      (request) =>
        paged(
          "contentTypes",
          [
            { id: "ct_product", key: "product", name: "Product", kind: "COLLECTION" },
            { id: "ct_article", key: "article", name: "Article", kind: "COLLECTION" },
          ],
          request,
        ),
    ],
    [
      listEntries,
      (request) =>
        paged(
          "entries",
          [{ id: "en_sample", title: "Sample page", contentTypeId: "ct_product" }],
          request,
        ),
    ],
  ];
}
