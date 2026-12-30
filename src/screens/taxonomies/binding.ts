import {
  getTaxonomy,
  listContentTypes,
  listLabels,
  listSpecForms,
  listTaxonomies,
  listTerms,
  updateTaxonomy,
  updateTaxonomyTerm,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type {
  Chip,
  FieldBindings,
  FormBinding,
  ListBinding,
  PageBinding,
  PageParams,
  Reading,
  RecordBinding,
} from "@/lib/pages/binding";

import { DeleteTaxonomyDialog } from "./DeleteTaxonomyDialog";
import { DeleteTermDialog } from "./DeleteTermDialog";
import { NameTranslations } from "./NameTranslations";
import { TermTree } from "./TermTree";
import { fromPairs, toPairs } from "@/lib/forms/key-value";
import { ClearTranslationDialog, translateDialog } from "../translation/translate-dialogs";
import { findTerm, parentOf, placed, type Placed, type Taxonomy, type Term } from "./taxonomies";

type Listed = Row<"listTaxonomies", "taxonomies">;
type Found = Row<"listTerms", "terms">;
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
  filters: {
    structure: {
      key: "hierarchical",
      options: ({ words }) => [
        { value: "true", label: words("tree") },
        { value: "false", label: words("flat") },
      ],
    },
    label: {
      key: "label",
      choices: {
        operation: listLabels,
        choice: (label: Row<"listLabels", "labels">) => ({
          value: label.key,
          label: label.displayName ?? label.name,
        }),
      },
    },
    created: { key: "created", range: true },
  },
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

/** Every term there is, whichever taxonomy it is of. */
const terms: ListBinding<Found> = {
  kind: "list",
  operation: listTerms,
  rowId: (term) => term.id,
  rowName: (term) => term.displayName,
  rowParams: ({ id, taxonomy }) => ({ id: taxonomy.id, termId: id }),
  counts: [{ words: "count-terms" }],
  filters: {
    taxonomy: {
      key: "taxonomyId",
      choices: {
        operation: listTaxonomies,
        choice: (taxonomy: Listed) => ({ value: taxonomy.id, label: taxonomy.name }),
      },
    },
    active: {
      key: "isActive",
      options: ({ words }) => [
        { value: "true", label: words("active") },
        { value: "false", label: words("inactive") },
      ],
    },
  },
  columns: {
    n: { value: (term) => ({ title: term.displayName, subtitle: term.slug }), sort: "name" },
    x: { value: ({ taxonomy }) => taxonomy.name },
    a: { value: (term, reading) => standing(term.isActive, reading) },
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
        "term-page-address": { value: ({ pathPattern }: Taxonomy) => pathPattern },
        description: { value: (taxonomy: Taxonomy) => taxonomy.description },
        "active-on-the-site": { value: (taxonomy: Taxonomy) => taxonomy.isActive !== false },
      },
    },
    "settings.translations": { kind: "custom", Component: NameTranslations, framed: true },
  },
};

const taxonomyFields: FieldBindings = {
  name: { name: "name", rules: { maxLength: 160 } },
  desc: { name: "description", rules: { maxLength: 500 } },
  tree: { name: "hierarchical" },
  types: { name: "contentTypeKeys", choices: contentTypes },
  path: { name: "pathPattern", rules: { maxLength: 200 } },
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
      ...(text(values.pathPattern) ? { pathPattern: text(values.pathPattern) } : {}),
      isActive: values.isActive !== false,
    } satisfies Created,
  }),
  after: (created: Answer<"createTaxonomy">, tools) =>
    created.taxonomy?.id ? tools.go("detail", { id: created.taxonomy.id }) : tools.go("list"),
};

const edit: FormBinding<Taxonomy> = {
  kind: "form",
  fields: {
    ...taxonomyFields,
    key: { name: "key" },
    // Asked only once the addresses would move; ticked, the server is told nothing.
    keepOld: {
      name: "keepOld",
      when: ({ pathPattern, pathWas }) => text(pathPattern) !== text(pathWas),
    },
  },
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
      pathPattern: taxonomy.pathPattern ?? "",
      pathWas: taxonomy.pathPattern ?? "",
      keepOld: true,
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
        ...(text(values.pathPattern) !== (taxonomy.pathPattern ?? "")
          ? {
              pathPattern: optional(values.pathPattern),
              ...(values.keepOld === false ? { redirectOldAddresses: false } : {}),
            }
          : {}),
      } satisfies Changes,
    }),
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

const termFields: FieldBindings = {
  name: { name: "name", rules: { maxLength: 160 } },
  // The design's prefix is one taxonomy's; where a term lives is each one's own.
  slug: {
    name: "slug",
    rules: SLUG,
    errors: ["term.slug_exists"],
    config: () => ({ prefix: undefined }),
  },
  parent: {
    name: "parentId",
    choices: {
      operation: getTaxonomy,
      pick: ({ taxonomy }: Answer<"getTaxonomy">): Placed[] =>
        taxonomy && taxonomy.hierarchical !== false ? placed(taxonomy.terms) : [],
      // Nothing goes under itself, or under what is under it.
      choice: ({ id, path, within }: Placed, _page, about?: Term) =>
        about && within.includes(about.id) ? null : { value: id, label: path },
    },
  },
  img: {
    name: "imageAssetId",
    control: "SETTING_IMAGE",
    errors: ["term.image_asset_unknown", "term.icon_or_image"],
  },
  spec: { name: "specFormId", choices: specForms, errors: ["term.spec_form_unknown"] },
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
      ...(text(values.parentId) ? { parentId: text(values.parentId) } : {}),
      ...(text(values.imageAssetId) ? { imageAssetId: text(values.imageAssetId) } : {}),
      ...(text(values.iconSlug) ? { iconSlug: text(values.iconSlug) } : {}),
      ...(text(values.specFormId) ? { specFormId: text(values.specFormId) } : {}),
      ...(pairs(values.metadata).length > 0 ? { metadata: fromPairs(pairs(values.metadata)) } : {}),
      isActive: values.isActive !== false,
    } satisfies TermCreated,
  }),
};

/** A term with where it stands, which only the tree says. */
type Opened = Term & { parentId: string | null };

/** The form that edits a term, which the taxonomy's own answer holds. */
const termEdit: FormBinding<Opened> = {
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
      pick: ({ taxonomy }: Answer<"getTaxonomy">, page: PageParams): Opened | undefined => {
        const all = taxonomy?.terms ?? [];
        const found = findTerm(all, page.termId);
        return found && { ...found, parentId: parentOf(all, found.id) ?? null };
      },
    },
    operation: updateTaxonomyTerm,
    name: (term) => term.name,
    initial: (term) => ({
      name: term.name,
      slug: term.slug,
      parentId: term.parentId ?? "",
      imageAssetId: term.imageAssetId ?? "",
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
        // Moving takes the whole branch along, and puts it last: said only when it is meant.
        ...(text(values.parentId) !== (term.parentId ?? "")
          ? { parentId: optional(values.parentId) }
          : {}),
        ...(text(values.imageAssetId) !== (term.imageAssetId ?? "")
          ? { imageAssetId: optional(values.imageAssetId) }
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

export const binding: PageBinding = {
  recordName: (taxonomy: Taxonomy) => taxonomy.name,
  views: { list: listing, terms, detail, form: create, edit, termForm: termCreate, termEdit },
  dialogs: {
    delete: { kind: "custom", Component: DeleteTaxonomyDialog },
    deleteTerm: { kind: "custom", Component: DeleteTermDialog },
    translate: { kind: "custom", Component: translateDialog("translate", "term") },
    translateTaxonomy: {
      kind: "custom",
      Component: translateDialog("translateTaxonomy", "taxonomy"),
    },
    clearTranslation: { kind: "custom", Component: ClearTranslationDialog },
  },
};
