import {
  getLayoutTemplate,
  listContentTypes,
  listEntries,
  listLayoutTemplates,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDateTime, formatNumber, metaLine } from "@/lib/format";
import type {
  ChoiceSource,
  Chip,
  FieldBindings,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  RecordSource,
} from "@/lib/pages/binding";

import { DeleteTemplateDialog } from "./DeleteTemplateDialog";
import { blocksIn, SHAPES, type Shape, type Template } from "./layout-templates";
import { shapeOf, TemplateTree } from "./TemplateTree";

type Listed = Row<"listLayoutTemplates", "templates">;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const optional = (value: unknown) => text(value) || null;

const KEY = { pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$", maxLength: 64 };

const source: RecordSource<Template> = {
  operation: getLayoutTemplate,
  pick: (answer: Answer<"getLayoutTemplate">) => answer.template,
};

const origin = ({ isSeeded }: Listed | Template, { words }: Reading): Chip =>
  isSeeded
    ? { label: words("preset"), tone: "info" }
    : { label: words("made-here"), tone: "neutral" };

const types: ChoiceSource = {
  operation: listContentTypes,
  choice: (type: Row<"listContentTypes", "contentTypes">) =>
    type.id ? { value: type.id, label: type.name ?? type.key ?? type.id } : null,
};

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listLayoutTemplates,
  rowId: ({ id }) => id,
  rowName: ({ name }) => name,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  columns: {
    name: { value: ({ name }) => name, sort: "name" },
    key: { value: ({ key }) => key, sort: "key" },
    rows: { value: ({ rows }) => rows.length },
    blocks: { value: (template) => blocksIn(template) },
    origin: { value: origin },
    created: { value: ({ createdAt }) => createdAt, sort: "createdAt" },
  },
  filters: {
    "content-type": { key: "contentTypeId", choices: types },
    created: { key: "created", range: true },
  },
};

const detail: RecordBinding<Template> = {
  kind: "record",
  source,
  title: ({ name }) => name,
  subtitle: (template, reading) =>
    metaLine([template.key, origin(template, reading).label], reading),
  chips: (template, reading) => [origin(template, reading)],
  blocks: {
    "structure.rows-and-blocks": { kind: "custom", Component: TemplateTree },
    "structure.details": {
      kind: "fields",
      rows: {
        key: { value: ({ key }: Template) => key },
        "content-type": {
          value: ({ contentTypeId }: Template, { words }) => contentTypeId ?? words("every-type"),
        },
        rows: {
          value: ({ rows }: Template, { locale }: Reading) => formatNumber(rows.length, { locale }),
        },
        blocks: {
          value: (template: Template, { locale }: Reading) =>
            formatNumber(blocksIn(template), { locale }),
        },
        created: {
          value: ({ createdAt }: Template, { locale }) =>
            createdAt ? formatDateTime(createdAt, { locale }) : null,
        },
        preset: { value: ({ isSeeded }: Template) => isSeeded },
      },
    },
    "description.fields": {
      kind: "fields",
      rows: { description: { value: ({ description }: Template) => description } },
    },
  },
};

const identity = {
  name: { name: "name", rules: { maxLength: 200 } },
  type: { name: "contentTypeId", choices: types },
  desc: { name: "description", rules: { maxLength: 1000 } },
} satisfies FieldBindings;

const create: FormBinding<Template> = {
  kind: "form",
  fields: {
    ...identity,
    key: { name: "key", rules: KEY },
    rows: {
      name: "rows",
      rules: { max: 50 },
      columns: {
        shape: {
          name: "shape",
          kind: "select",
          options: ({ locale }) =>
            SHAPES.map((shape) => ({ value: shape, label: shapeOf(shape, locale) })),
          ltr: true,
        },
      },
      newRow: { shape: "12" },
    },
  },
  initial: { rows: [] },
  request: (values) => ({
    body: {
      key: text(values.key),
      name: text(values.name),
      contentTypeId: optional(values.contentTypeId),
      description: optional(values.description),
      ...(((values.rows ?? []) as { shape?: string }[]).length > 0
        ? {
            rows: ((values.rows ?? []) as { shape?: string }[]).map(({ shape }) => ({
              shape: (shape ?? "12") as Shape,
            })),
          }
        : {}),
    } satisfies Body<"createLayoutTemplate">,
  }),
  after: ({ template }: Answer<"createLayoutTemplate">, tools) =>
    tools.go("detail", { id: template.id }),
};

/** Whatever page the writer names, found by its title. */
const pages: ChoiceSource = {
  operation: listEntries,
  choice: (entry: Row<"listEntries", "entries">) =>
    entry.id ? { value: entry.id, label: entry.title ?? entry.id } : null,
};

const capture: FormDialogBinding<undefined> = {
  kind: "form",
  fields: {
    entry: {
      name: "entryId",
      choices: { ...pages, search: { first: { operation: listEntries } } },
    },
    name: { name: "name", rules: { maxLength: 200 } },
    key: { name: "key", rules: KEY },
    desc: { name: "description", rules: { maxLength: 1000 } },
  },
  request: (values) => ({
    body: {
      entryId: text(values.entryId),
      name: text(values.name),
      key: text(values.key),
      description: optional(values.description),
    },
  }),
  after: ({ template }: Answer<"captureLayoutTemplate">, tools) =>
    tools.go("detail", { id: template.id }),
};

const edit: FormDialogBinding<Template | Listed> = {
  kind: "form",
  fields: { ...identity, key: { name: "key" } },
  initial: (template) => ({
    name: template.name,
    contentTypeId: template.contentTypeId ?? null,
    description: template.description ?? "",
    key: template.key,
  }),
  request: ({ name, contentTypeId, description }, _page, { id }) => ({
    params: { id },
    body: {
      name: text(name),
      contentTypeId: optional(contentTypeId),
      description: optional(description),
    } satisfies Body<"updateLayoutTemplate">,
  }),
};

export const binding: PageBinding = {
  recordName: ({ name }: Template) => name,
  views: { list, detail, form: create },
  dialogs: { capture, edit, delete: { kind: "custom", Component: DeleteTemplateDialog } },
};
