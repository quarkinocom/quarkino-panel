import {
  getTaxonomy,
  listContentTypes,
  listSpecForms,
  listTaxonomies,
  updateTaxonomy,
  updateTaxonomyTerm,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { locales } from "@/i18n/config";
import { formatLanguage } from "@/lib/format";
import type {
  Chip,
  FieldBindings,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  PageParams,
  Reading,
  RecordBinding,
} from "@/lib/pages/binding";

import { DeleteTaxonomyDialog } from "./DeleteTaxonomyDialog";
import { DeleteTermDialog } from "./DeleteTermDialog";
import { TermTree } from "./TermTree";
import { fromPairs, toPairs } from "@/lib/forms/key-value";
import { findTerm, type Taxonomy, type Term } from "./taxonomies";

type Listed = Row<"listTaxonomies", "taxonomies">;
type Created = Body<"createTaxonomy">;
type Changes = Body<"updateTaxonomy">;
type TermCreated = Body<"createTaxonomyTerm">;
type TermChanges = Body<"updateTaxonomyTerm">;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
/** A box left empty is cleared, which the contract says as `null`. */
const optional = (value: unknown) => text(value) || null;
/** The rows of a key and value field. */
const pairs = (value: unknown) => (Array.isArray(value) ? toPairs(value) : []);
const list = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((one): one is string => typeof one === "string") : [];

const SLUG = { pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$", maxLength: 160 };
const KEY = { pattern: "^[a-z0-9]+(?:[_-][a-z0-9]+)*$", maxLength: 80 };

const structure = ({ hierarchical }: { hierarchical?: boolean }, { words }: Reading): Chip =>
  hierarchical === false
    ? { label: words("flat"), tone: "neutral" }
    : { label: words("tree"), tone: "info" };

const standing = (active: boolean | undefined, { words }: Reading): Chip =>
  active === false
    ? { label: words("inactive"), tone: "neutral" }
    : { label: words("active"), tone: "success" };

const types = (keys: readonly string[] | undefined, { words }: Reading) =>
  keys && keys.length > 0 ? keys.join(", ") : words("all-types");

/**
 * The keys, each named by the type it stands for; none means every type, said
 * as one name of its own so a lookup that cannot name it keeps it.
 */
const typeChips = (keys: readonly string[] | undefined, reading: Reading) =>
  (keys && keys.length > 0 ? keys : [types(keys, reading)]).map((label) => ({
    label,
    tone: "neutral" as const,
  }));

const count = (terms: readonly Term[]): number =>
  terms.reduce((sum, term) => sum + 1 + count(term.children), 0);

/** The content types a taxonomy may be used on, read from the contract's own list. */
const contentTypes = {
  operation: listContentTypes,
  choice: (type: Row<"listContentTypes", "contentTypes">) =>
    type.key ? { value: type.key, label: type.name || type.key } : null,
};

/** Only a form a person made. */
const specForms = {
  operation: listSpecForms,
  choice: (form: Row<"listSpecForms", "forms">) => ({ value: form.id, label: form.name }),
};

const listing: ListBinding<Listed> = {
  kind: "list",
  operation: listTaxonomies,
  rowId: (taxonomy) => taxonomy.id,
  rowName: (taxonomy) => taxonomy.name,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  columns: {
    n: { value: (taxonomy) => taxonomy.name },
    k: { value: (taxonomy) => taxonomy.key, sort: "key" },
    s: { value: (taxonomy, reading) => structure(taxonomy, reading) },
    t: {
      // The keys are named by the types they stand for; none means every type.
      value: ({ contentTypeKeys }, reading) => typeChips(contentTypeKeys, reading),
      names: contentTypes,
    },
    a: { value: (taxonomy, reading) => standing(taxonomy.isActive, reading) },
    u: { value: (taxonomy) => taxonomy.updatedAt },
  },
};

const detail: RecordBinding<Taxonomy> = {
  kind: "record",
  source: {
    operation: getTaxonomy,
    pick: (answer: Answer<"getTaxonomy">) => answer.taxonomy,
  },
  title: (taxonomy) => taxonomy.name,
  subtitle: (taxonomy, reading) =>
    reading.words("detail-sub", {
      key: taxonomy.key,
      structure: structure(taxonomy, reading).label,
      count: count(taxonomy.terms),
    }),
  chips: (taxonomy, reading) => [
    standing(taxonomy.isActive, reading),
    structure(taxonomy, reading),
  ],
  blocks: {
    "terms.term-tree": { kind: "custom", Component: TermTree, framed: true },
    "settings.fields": {
      kind: "fields",
      rows: {
        key: { value: (taxonomy: Taxonomy) => taxonomy.key },
        structure: { value: (taxonomy: Taxonomy, reading) => structure(taxonomy, reading).label },
        "for-types": {
          value: ({ contentTypeKeys }: Taxonomy, reading) => typeChips(contentTypeKeys, reading),
          names: contentTypes,
        },
        description: { value: (taxonomy: Taxonomy) => taxonomy.description },
        "active-on-the-site": { value: (taxonomy: Taxonomy) => taxonomy.isActive !== false },
      },
    },
  },
};

const taxonomyFields: FieldBindings = {
  name: { name: "name", rules: { maxLength: 160 } },
  desc: { name: "description", rules: { maxLength: 500 } },
  tree: { name: "hierarchical" },
  types: { name: "contentTypeKeys", choices: contentTypes },
  active: { name: "isActive" },
};

const create: FormBinding<Taxonomy> = {
  kind: "form",
  fields: {
    ...taxonomyFields,
    key: { name: "key", rules: KEY, errors: ["taxonomy.key_exists"] },
  },
  initial: { hierarchical: true, isActive: true },
  request: (values) => ({
    body: {
      name: text(values.name),
      key: text(values.key),
      ...(text(values.description) ? { description: text(values.description) } : {}),
      hierarchical: values.hierarchical !== false,
      contentTypeKeys: list(values.contentTypeKeys),
      isActive: values.isActive !== false,
    } satisfies Created,
  }),
  after: (created: Answer<"createTaxonomy">, tools) =>
    created.taxonomy?.id ? tools.go("detail", { id: created.taxonomy.id }) : tools.go("list"),
};

const edit: FormBinding<Taxonomy> = {
  kind: "form",
  fields: { ...taxonomyFields, key: { name: "key" } },
  request: () => {
    throw new Error("The edit page never creates.");
  },
  edit: {
    source: {
      operation: getTaxonomy,
      pick: (answer: Answer<"getTaxonomy">) => answer.taxonomy,
    },
    operation: updateTaxonomy,
    name: (taxonomy) => taxonomy.name,
    initial: (taxonomy) => ({
      name: taxonomy.name,
      key: taxonomy.key,
      description: taxonomy.description,
      hierarchical: taxonomy.hierarchical !== false,
      contentTypeKeys: taxonomy.contentTypeKeys ?? [],
      isActive: taxonomy.isActive !== false,
    }),
    request: (values, params, taxonomy) => ({
      params: { id: params.id ?? taxonomy.id },
      body: {
        name: text(values.name),
        description: optional(values.description),
        hierarchical: values.hierarchical !== false,
        contentTypeKeys: list(values.contentTypeKeys),
        isActive: values.isActive !== false,
      } satisfies Changes,
    }),
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

const termFields: FieldBindings = {
  name: { name: "name", rules: { maxLength: 160 } },
  slug: { name: "slug", rules: SLUG, errors: ["term.slug_exists"] },
  spec: { name: "specFormId", choices: specForms },
  active: { name: "isActive" },
};

const termCreate: FormBinding<Term> = {
  kind: "form",
  fields: {
    ...termFields,
    desc: { name: "description", rules: { maxLength: 1000 } },
    icon: { name: "iconSlug", rules: { maxLength: 120 }, autocomplete: "off" },
    meta: { name: "metadata" },
  },
  initial: { isActive: true },
  request: (values) => ({
    body: {
      name: text(values.name),
      slug: text(values.slug),
      ...(text(values.description) ? { description: text(values.description) } : {}),
      ...(text(values.iconSlug) ? { iconSlug: text(values.iconSlug) } : {}),
      ...(text(values.specFormId) ? { specFormId: text(values.specFormId) } : {}),
      ...(pairs(values.metadata).length > 0 ? { metadata: fromPairs(pairs(values.metadata)) } : {}),
      isActive: values.isActive !== false,
    } satisfies TermCreated,
  }),
};

/** The form that edits a term, which the taxonomy's own answer holds. */
const termEdit: FormBinding<Term> = {
  kind: "form",
  fields: {
    ...termFields,
    desc: { name: "description", rules: { maxLength: 1000 } },
    icon: { name: "iconSlug", rules: { maxLength: 120 }, autocomplete: "off" },
    meta: { name: "metadata" },
  },
  request: () => {
    throw new Error("The edit page never creates.");
  },
  edit: {
    source: {
      operation: getTaxonomy,
      pick: (answer: Answer<"getTaxonomy">, page: PageParams) =>
        findTerm(answer.taxonomy?.terms ?? [], page.termId),
    },
    operation: updateTaxonomyTerm,
    name: (term) => term.name,
    initial: (term) => ({
      name: term.name,
      slug: term.slug,
      specFormId: term.specFormId,
      description: term.description ?? "",
      iconSlug: term.iconSlug ?? "",
      metadata: toPairs(term.metadata),
      isActive: term.isActive,
    }),
    request: (values, params, term) => ({
      params: { id: params.id ?? "", termId: params.termId ?? term.id },
      body: {
        name: text(values.name),
        // An address that did not change is not sent: it would be refused as taken.
        ...(text(values.slug) && text(values.slug) !== term.slug
          ? { slug: text(values.slug) }
          : {}),
        specFormId: optional(values.specFormId),
        description: optional(values.description),
        iconSlug: optional(values.iconSlug),
        // Sent only when a row was changed: a value that is not text is read
        // as text, and would come back so if it were written unasked.
        ...(JSON.stringify(fromPairs(pairs(values.metadata))) !==
        JSON.stringify(fromPairs(toPairs(term.metadata)))
          ? { metadata: fromPairs(pairs(values.metadata)) }
          : {}),
        isActive: values.isActive !== false,
      } satisfies TermChanges,
    }),
    title: "term-edit-title",
    submit: "term-edit-submit",
    toast: "term-edit-toast",
  },
};

/** The languages the panel is written in: a name is saved in one at a time. */
const translate: FormDialogBinding<Term> = {
  kind: "form",
  fields: {
    loc: {
      name: "locale",
      options: (reading) =>
        locales.map((locale) => ({ value: locale, label: formatLanguage(locale, reading) })),
    },
    name: { name: "name" },
    desc: { name: "description" },
  },
  request: ({ locale, name, description }, params, term) => ({
    params: { id: params.id ?? "", termId: term.id, locale: text(locale) },
    body: {
      name: text(name),
      ...(text(description) ? { description: text(description) } : {}),
    } satisfies Body<"setTaxonomyTermTranslation">,
  }),
};

export const binding: PageBinding = {
  recordName: (taxonomy: Taxonomy) => taxonomy.name,
  views: { list: listing, detail, form: create, edit, termForm: termCreate, termEdit },
  dialogs: {
    delete: { kind: "custom", Component: DeleteTaxonomyDialog },
    deleteTerm: { kind: "custom", Component: DeleteTermDialog },
    translate,
  },
};
