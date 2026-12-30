import {
  getContentField,
  getContentType,
  getFieldSet,
  listContentFields,
  listContentTypes,
  listFieldOptionSources,
  listFieldSets,
  listSpecForms,
  listTaxonomies,
  listUploadPolicies,
  updateContentField,
  updateContentType,
  updateFieldSet,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import { formatList, metaLine } from "@/lib/format";
import type {
  AskedAgain,
  ChoiceSource,
  ConfirmDialogBinding,
  FieldBinding,
  FieldsBlockBinding,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  RecordSource,
  TableBlockBinding,
} from "@/lib/pages/binding";

import {
  addressesOf,
  attachBody,
  attachedRows,
  cardChoices,
  FIELD_TYPES,
  fieldBody,
  fieldChanges,
  fieldValues,
  hereChanges,
  hereValues,
  holdsMembers,
  isChoice,
  isComposed,
  isFile,
  isMany,
  isOwnChoice,
  isPlain,
  isText,
  memberRows,
  membersOf,
  MEMBER_TYPES,
  moved,
  nameOf,
  pathMoves,
  ruleOf,
  settingsOf,
  sourceName,
  startsComposing,
  stateChip,
  stopsComposing,
  typeChanges,
  typeChip,
  typeName,
  typeValues,
  type AttachedRow,
  type Attachment,
  type ContentType,
  type OptionSource,
  type Field,
  type FieldSet,
  type Member,
  type TypeRow,
} from "./content-types";
import { PreviewDialog } from "./PreviewDialog";
import { SaleRules } from "./SaleRules";

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const showInactive = {
  key: "includeInactive",
  reveals: "true",
  options: ({ words }: Reading) => [{ value: "true", label: words("show-inactive") }],
};
const created = { key: "created", range: true } as const;

/* ---- Types -------------------------------------------------------------- */

const KINDS = { collection: "COLLECTION", singleton: "SINGLETON", block: "BLOCK" } as const;
const KIND_TONES = { COLLECTION: "info", SINGLETON: "progress", BLOCK: "neutral" } as const;
const kindChip = (kind: TypeRow["kind"], { words }: Reading) =>
  kind ? { label: words(`kind-${kind}`), tone: KIND_TONES[kind] } : null;

const thisType: RecordSource<ContentType> = {
  operation: getContentType,
  pick: (answer: Answer<"getContentType">) => answer.contentType,
};

const list: ListBinding<TypeRow> = {
  kind: "list",
  operation: listContentTypes,
  rowId: ({ id }) => id!,
  rowName: ({ name, key }) => name ?? key ?? "",
  rowParams: ({ id }) => ({ id: id! }),
  counts: [{ words: "count-total" }, { words: "count-blocks", filters: { kind: "BLOCK" } }],
  figures: [
    {
      name: "active",
      words: "figure-active",
      filter: { key: "isActive", value: "true" },
      tone: "success",
    },
    {
      name: "inactive",
      words: "figure-inactive",
      filter: { key: "isActive", value: "false" },
      tone: "neutral",
    },
  ],
  columns: {
    name: { value: ({ name, description }) => ({ title: name ?? "", subtitle: description }) },
    key: { value: ({ key }) => key },
    kind: { value: ({ kind }, reading) => kindChip(kind, reading) },
    route: { value: ({ isRoutable }) => isRoutable },
    active: { value: ({ isActive }, reading) => stateChip(isActive, reading) },
  },
  filters: {
    kind: {
      key: "kind",
      options: ({ words }) =>
        Object.values(KINDS).map((value) => ({ value, label: words(`kind-${value}`) })),
    },
    active: {
      key: "isActive",
      options: ({ words }) => [
        { value: "true", label: words("active") },
        { value: "false", label: words("inactive") },
      ],
    },
    created,
  },
  // The board's tabs, one for each kind, each counted by the server. The
  // server keeps no saved views of types, so these are all there are.
  savedViews: {
    resource: "content_types",
    presets: {
      operation: listContentTypes,
      items: Object.values(KINDS).map((kind) => ({
        id: kind.toLowerCase(),
        label: `tab-${kind}`,
        filters: () => ({ kind }),
      })),
    },
  },
};

/** What an attachment's `group` is expected to be. Another word is shown as it is. */
const GROUPS = ["general", "contact", "address", "billing", "preferences", "internal"];
const groupName = (group: string | null | undefined, { words }: Reading) =>
  group && GROUPS.includes(group) ? words(`group-${group}`) : group;

const attached: TableBlockBinding<AttachedRow> = {
  kind: "table",
  operation: getContentType,
  pick: attachedRows,
  rowId: ({ fieldId }) => fieldId!,
  rowName: nameOf,
  rowParams: ({ fieldId }) => ({ id: fieldId! }),
  empty: "no-fields",
  columns: {
    l: { value: (field) => ({ title: nameOf(field), subtitle: field.key }) },
    ty: { value: ({ type }, reading) => typeChip(type, reading) },
    g: { value: ({ group }, reading) => groupName(group, reading) },
    r: { value: ({ required }) => required },
    x: { value: ruleOf },
  },
};

interface Relation {
  key: string;
  fromTypeKey: string;
  fromFieldKey: string;
}
const NO_RELATIONS: Relation[] = [];
const relations: TableBlockBinding<Relation> = {
  kind: "table",
  operation: getContentType,
  pick: ({ contentType }: Answer<"getContentType">) =>
    (contentType?.config?.reverseRelations as Relation[] | undefined) ?? NO_RELATIONS,
  rowId: ({ key }) => key,
  rowName: ({ key }) => key,
  empty: "no-relations",
  columns: {
    k: { value: ({ key }) => key },
    f: { value: ({ fromTypeKey, fromFieldKey }) => `${fromTypeKey}.${fromFieldKey}` },
  },
};

const detail: RecordBinding<ContentType> = {
  kind: "record",
  source: thisType,
  title: ({ name, key }) => name ?? key ?? "",
  subtitle: ({ key, kind, isRoutable, searchable }, { words, locale }) =>
    metaLine(
      [
        key,
        kind && words(`kind-${kind}`),
        isRoutable && words("public-pages"),
        searchable && words("searched"),
      ],
      { locale },
    ),
  chips: (type, reading) => [
    stateChip(type.isActive, reading),
    ...(settingsOf(type).sold ? [{ label: reading.words("sold"), tone: "progress" as const }] : []),
  ],
  blocks: {
    "fields.fields-in-form-order": attached,
    "fields.type-shape": {
      kind: "fields",
      rows: {
        key: { value: ({ key }) => key },
        kind: {
          value: ({ kind }, { words }) =>
            kind ? words("fixed", { kind: words(`kind-${kind}`) }) : null,
        },
        "public-pages": { value: ({ isRoutable }) => isRoutable === true },
        "in-site-search": { value: ({ searchable }) => searchable === true },
      },
    } satisfies FieldsBlockBinding<ContentType>,
    "configuration.behaviour": {
      kind: "fields",
      rows: {
        "page-address": {
          value: (type, { words }) => {
            if (!type.isRoutable) return null;
            const { composed, path } = settingsOf(type);
            return composed ? words("composed-addresses") : path || "/{slug}";
          },
        },
        "list-card-fields": {
          value: (type, { locale }) => {
            const named = settingsOf(type).card.map(({ field }) => {
              const own = type.fields?.find(({ key }) => key === field);
              return own ? nameOf(own) : field;
            });
            return named.length > 0 ? formatList(named, { locale }) : null;
          },
        },
        "inherits-from": {
          value: (type, { words }) => {
            const field = settingsOf(type).inheritsFrom;
            return field ? words("by-field", { field }) : null;
          },
        },
        "page-tree": {
          value: (type, { words }) => {
            const { tree, depth } = settingsOf(type);
            return tree ? words("levels", { count: depth }) : words("off");
          },
        },
        "row-and-column-layout": { value: (type) => settingsOf(type).layout },
        pinning: { value: (type) => settingsOf(type).pinning },
        "default-spec-form": { value: (type) => settingsOf(type).specForm },
        "reviews-and-ratings": {
          value: (type, { words }) => {
            const { reviews, rated, scale } = settingsOf(type);
            if (!reviews) return words("off");
            return rated ? words("stars", { count: scale }) : words("on");
          },
        },
      },
    } satisfies FieldsBlockBinding<ContentType>,
    "configuration.reverse-relations": relations,
  },
};

const form: FormBinding<ContentType> = {
  kind: "form",
  fields: {
    name: { name: "name" },
    key: {
      name: "key",
      rules: { pattern: "^[a-z][a-z0-9_-]*$" },
      errors: ["content.type_key_exists"],
    },
    kind: { name: "kind", values: KINDS },
    desc: { name: "description" },
    route: { name: "isRoutable" },
    search: { name: "searchable" },
  },
  initial: { kind: "COLLECTION", isRoutable: true, searchable: true },
  request: (values) => ({
    body: {
      name: text(values.name),
      key: text(values.key),
      kind: values.kind as Body<"createContentType">["kind"],
      description: text(values.description) || null,
      isRoutable: values.isRoutable === true,
      searchable: values.searchable === true,
    } satisfies Body<"createContentType">,
  }),
  after: ({ contentType }: Answer<"createContentType">, tools) =>
    tools.go("detail", { id: contentType!.id! }),
};

const attachedOf = (answer: Answer<"getContentType">) => answer.contentType?.fields ?? [];
/** The type's own fields, by key: those an entry could inherit through, or any. */
const ownFields = (only?: "REFERENCE"): ChoiceSource => ({
  operation: getContentType,
  pick: attachedOf,
  choice: (field: Attachment) =>
    only && field.type !== only ? null : { value: field.key!, label: nameOf(field) },
});

const isTree = ({ tree }: FormValues) => tree === true;
const isReviewed = ({ reviews }: FormValues) => reviews === true;

const settings: FormBinding<ContentType> = {
  kind: "form",
  fields: {
    name: { name: "name" },
    key: { name: "key" },
    desc: { name: "description" },
    route: { name: "isRoutable" },
    pathPattern: {
      name: "path",
      rules: { maxLength: 200 },
      errors: ["config.pathPattern"],
      held: isComposed,
    },
    // Asked only once the addresses would move; ticked, the server is told nothing.
    keepOld: { name: "keepOld", when: pathMoves },
    search: { name: "searchable" },
    active: { name: "isActive" },
    card: {
      name: "card",
      errors: ["config.card"],
      rules: { max: 12 },
      columns: {
        field: {
          name: "field",
          kind: "select",
          options: (_reading, about: ContentType | undefined) => (about ? cardChoices(about) : []),
          required: true,
          unique: true,
        },
      },
    },
    inh: {
      name: "inheritsFrom",
      choices: ownFields("REFERENCE"),
      errors: ["config.inheritsFrom"],
    },
    crumb: {
      name: "breadcrumb",
      choices: ownFields("REFERENCE"),
      errors: ["config.breadcrumbParentField"],
    },
    rev: {
      name: "relations",
      errors: ["config.reverseRelations"],
      columns: {
        key: { name: "key", ltr: true },
        "from-type": { name: "fromTypeKey", ltr: true },
        "from-field": { name: "fromFieldKey", ltr: true },
      },
    },
    spec: {
      name: "specForm",
      errors: ["config.specFormKey"],
      choices: {
        operation: listSpecForms,
        choice: ({ key, name, isActive }: Row<"listSpecForms", "forms">) =>
          isActive ? { value: key, label: name } : null,
      },
    },
    tree: { name: "tree" },
    depth: {
      name: "depth",
      rules: { min: 1, max: 20 },
      errors: ["config.hierarchy"],
      when: isTree,
    },
    composed: { name: "composed", errors: ["config.hierarchy.composedUrls"], when: isTree },
    keepOldTree: { name: "keepOldTree", when: startsComposing },
    layout: { name: "layout" },
    pin: { name: "pinning" },
    ugc: { name: "reviews" },
    scale: {
      name: "scale",
      rules: { min: 2 },
      errors: ["config.ugc.rating"],
      when: isReviewed,
    },
    reply: {
      name: "replies",
      rules: { min: 1, max: 5 },
      errors: ["config.ugc.maxDepth"],
      when: isReviewed,
    },
  },
  edit: {
    source: thisType,
    operation: updateContentType,
    name: ({ name, key }) => name ?? key ?? "",
    initial: typeValues,
    request: (values, _page, type) => ({
      body: { ...typeChanges(values, type), version: type.version },
    }),
    asksFirst: (values, type) =>
      stopsComposing({ ...values, ...addressesOf(type) }) ? "composedOff" : null,
  },
};

/** The same save, once it is known that the addresses made from the tree stop working. */
const composedOff: ConfirmDialogBinding<AskedAgain<ContentType>> = {
  kind: "confirm",
  request: ({ record, values }) => ({
    params: { id: record.id! },
    body: {
      ...typeChanges(values, record),
      version: record.version,
    } satisfies Body<"updateContentType">,
  }),
  after: (_answer, tools, { record }) => tools.go("detail", { id: record.id! }),
};

const attach: FormDialogBinding<ContentType> = {
  kind: "form",
  fields: {
    field: {
      name: "fieldId",
      errors: ["content.field_already_attached"],
      choices: {
        operation: listContentFields,
        choice: ({ id, key, label, type }: Field, _page, about: ContentType) =>
          about.fields?.some(({ fieldId }) => fieldId === id)
            ? null
            : { value: id!, label: `${label} · ${key} · ${type}` },
      },
    },
    label: { name: "labelOverride" },
    group: {
      name: "group",
      options: ({ words }) => GROUPS.map((value) => ({ value, label: words(`group-${value}`) })),
    },
    req: { name: "required" },
    when: { name: "controls", choices: ownFields(), errors: ["visibleWhen"] },
    equals: {
      name: "equals",
      rules: { maxLength: 500 },
      when: ({ controls }) => Boolean(controls),
    },
    perm: { name: "readPermission", rules: { maxLength: 80 } },
    write: { name: "writePermission", rules: { maxLength: 80 } },
  },
  request: (values, _page, type) => ({ body: attachBody(values, type) }),
};

/** What this type says of a field it has, and no other. */
const fieldHere: FormDialogBinding<AttachedRow> = {
  kind: "form",
  fields: {
    label: { name: "labelOverride", rules: { maxLength: 200 } },
    group: {
      name: "group",
      options: ({ words }) => GROUPS.map((value) => ({ value, label: words(`group-${value}`) })),
    },
    req: { name: "required" },
    when: {
      name: "controls",
      errors: ["visibleWhen"],
      choices: {
        operation: getContentType,
        pick: attachedOf,
        choice: (field: Attachment, _page, about: AttachedRow) =>
          field.key === about.key ? null : { value: field.key!, label: nameOf(field) },
      },
    },
    equals: {
      name: "equals",
      rules: { maxLength: 500 },
      when: ({ controls }) => Boolean(controls),
    },
    read: { name: "readPermission", rules: { maxLength: 80 } },
    write: { name: "writePermission", rules: { maxLength: 80 } },
  },
  initial: hereValues,
  request: (values, _page, row) => ({
    params: { fieldId: row.fieldId! },
    body: hereChanges(values, row),
  }),
};

/* ---- Fields ------------------------------------------------------------- */

const setChoices: ChoiceSource = {
  operation: listFieldSets,
  choice: ({ key, name }: FieldSet) => ({ value: key!, label: name ?? key! }),
};

const fields: ListBinding<Field> = {
  kind: "list",
  operation: listContentFields,
  rowId: ({ id }) => id!,
  rowName: ({ label, key }) => label ?? key ?? "",
  rowParams: ({ id }) => ({ id: id! }),
  counts: [{ words: "count-fields" }],
  columns: {
    l: { value: ({ label, key }) => ({ title: label ?? "", subtitle: key }) },
    ty: { value: ({ type }, reading) => typeChip(type, reading) },
    set: { value: ({ fieldSetKey }) => fieldSetKey },
    a: { value: ({ isActive }, reading) => stateChip(isActive, reading) },
  },
  filters: { created, "inactive-fields": showInactive },
};

const isType =
  (type: string) =>
  ({ type: chosen }: FormValues) =>
    chosen === type;
const lengths = { rules: { min: 0 }, when: isText } satisfies Partial<FieldBinding>;

const fieldForm: FormBinding<Field> = {
  kind: "form",
  fields: {
    label: { name: "label" },
    key: {
      name: "key",
      rules: { pattern: "^[a-z][a-z0-9_]*$" },
      errors: [
        "content.field_key_exists",
        "content.field_key_has_values",
        "content.field_widen_with_rename",
      ],
    },
    type: {
      name: "type",
      errors: ["content.field_type_has_values"],
      options: (reading) =>
        FIELD_TYPES.map((value) => ({ value, label: typeName(value, reading) })),
    },
    ref: {
      name: "refContentTypeKey",
      errors: ["config.refContentTypeKey"],
      when: isType("REFERENCE"),
      choices: {
        operation: listContentTypes,
        choice: ({ key, name }: TypeRow) => ({ value: key!, label: name ?? key! }),
      },
    },
    taxonomy: {
      name: "taxonomyKey",
      errors: ["config.taxonomyKey"],
      when: isType("TAXONOMY"),
      choices: {
        operation: listTaxonomies,
        choice: ({ key, name }: Row<"listTaxonomies", "taxonomies">) => ({
          value: key,
          label: name,
        }),
      },
    },
    multiple: { name: "multiple", when: isType("TAXONOMY") },
    kind: {
      name: "assetKind",
      errors: ["config.assetKind"],
      when: isMany,
      options: ({ words }) =>
        ["IMAGE", "VIDEO", "RAW"].map((value) => ({ value, label: words(`asset-${value}`) })),
    },
    access: {
      name: "access",
      errors: ["config.access"],
      when: isType("ALBUM"),
      options: ({ words }) =>
        ["public", "members", "lead"].map((value) => ({ value, label: words(`access-${value}`) })),
    },
    policy: {
      name: "uploadPolicyKey",
      errors: ["config.uploadPolicyKey"],
      when: isFile,
      choices: {
        operation: listUploadPolicies,
        choice: ({ key, displayTitle }: Row<"listUploadPolicies", "policies">) =>
          key ? { value: key, label: displayTitle || key } : null,
      },
    },
    ph: { name: "placeholder" },
    help: { name: "helpText" },
    opts: {
      name: "options",
      errors: ["config.options", "content.option_has_values"],
      when: (values) => isChoice(values) && !text(values.optionsFrom),
      columns: { value: { name: "value", ltr: true }, label: { name: "label" } },
    },
    from: {
      name: "optionsFrom",
      errors: ["config.optionsFrom", "content.field_option_source_unknown"],
      when: isChoice,
      // Only the sources of modules that are on are listed: core refuses any other.
      choices: {
        operation: listFieldOptionSources,
        params: () => ({}),
        pick: ({ items }: Answer<"listFieldOptionSources">) => items,
        choice: (source: OptionSource, _page, _about, reading) => ({
          value: source.key,
          label: sourceName(source, reading),
        }),
      },
    },
    facet: { name: "facet", errors: ["config.facet"], when: isOwnChoice },
    variant: { name: "variantOption", errors: ["config.variantOption"], when: isOwnChoice },
    shared: { name: "shared" },
    unique: {
      name: "unique",
      errors: ["config.unique"],
      when: ({ shared }) => shared === true,
    },
    pattern: {
      name: "pattern",
      rules: { maxLength: 200 },
      errors: ["config.pattern", "content.field_pattern_invalid"],
      when: isPlain,
    },
    checksum: {
      name: "checksum",
      errors: ["config.checksum", "content.field_checksum_invalid"],
      when: isPlain,
      options: ({ words }) =>
        ["luhn", "mod11_descending"].map((value) => ({ value, label: words(`check-${value}`) })),
    },
    min: { name: "minLength", ...lengths },
    max: { name: "maxLength", ...lengths },
    least: { name: "min", errors: ["config.min"], when: isType("NUMBER") },
    most: { name: "max", errors: ["config.max"], when: isType("NUMBER") },
    set: {
      name: "fieldSetKey",
      errors: ["config.subFields", "config.itemFields"],
      when: holdsMembers,
      choices: setChoices,
    },
    active: { name: "isActive" },
  },
  initial: { type: "TEXT", multiple: true, assetKind: "IMAGE", access: "public", isActive: true },
  request: (values) => ({ body: fieldBody(values) }),
  edit: {
    source: {
      operation: getContentField,
      pick: (answer: Answer<"getContentField">) => answer.field,
    },
    operation: updateContentField,
    name: ({ label, key }) => label ?? key ?? "",
    initial: fieldValues,
    request: (values, _page, field) => ({ body: fieldChanges(values, field) }),
    title: "edit-field",
    submit: "save",
    toast: "field-saved",
    asksAgain: {
      "content.field_key_has_values": "renameForce",
      "content.option_has_values": "optionForce",
      "content.item_field_has_values": "renameForce",
    },
  },
};

/** The same change, sent once more with leave to do it although values are stored. */
const saveAnyway: ConfirmDialogBinding<AskedAgain<Field>> = {
  kind: "confirm",
  values: ({ reason }) => ({ reason }),
  request: ({ record, values }) => ({
    params: { id: record.id! },
    body: { ...fieldChanges(values, record), force: true } satisfies Body<"updateContentField">,
  }),
  after: (_answer, tools) => tools.go("fields"),
};

/* ---- Field sets --------------------------------------------------------- */

const thisSet: RecordSource<FieldSet> = {
  operation: getFieldSet,
  pick: (answer: Answer<"getFieldSet">) => answer.fieldSet,
};

const fieldSets: ListBinding<FieldSet> = {
  kind: "list",
  operation: listFieldSets,
  rowId: ({ id }) => id!,
  rowName: ({ name, key }) => name ?? key ?? "",
  rowParams: ({ id }) => ({ id: id! }),
  counts: [{ words: "count-sets" }],
  columns: {
    n: { value: ({ name, key }) => ({ title: name ?? "", subtitle: key }), sort: "key" },
    m: { value: ({ members }) => members?.length ?? 0 },
    u: { value: ({ usedBy }) => usedBy },
    a: { value: ({ isActive }, reading) => stateChip(isActive, reading) },
  },
  filters: { "inactive-ones": showInactive },
};

const NO_MEMBERS: Member[] = [];
const fieldSet: RecordBinding<FieldSet> = {
  kind: "record",
  source: thisSet,
  title: ({ name, key }) => name ?? key ?? "",
  subtitle: ({ key, members, usedBy }, { words, locale }) =>
    metaLine(
      [
        key,
        words("members", { count: members?.length ?? 0 }),
        words("used-in", { count: usedBy ?? 0 }),
      ],
      { locale },
    ),
  chips: ({ isActive }, reading) => [stateChip(isActive, reading)],
  blocks: {
    "members.table": {
      kind: "table",
      operation: getFieldSet,
      pick: (answer: Answer<"getFieldSet">) => answer.fieldSet?.members ?? NO_MEMBERS,
      rowId: ({ key }) => key,
      rowName: ({ label }) => label,
      empty: "no-members",
      columns: {
        l: { value: ({ label, key }) => ({ title: label, subtitle: key }) },
        t: { value: ({ type }, reading) => typeChip(type, reading) },
        r: { value: ({ required }) => required === true },
      },
    } satisfies TableBlockBinding<Member>,
  },
};

const setValues = (set: FieldSet): FormValues => ({
  key: set.key,
  name: set.name,
  description: set.description ?? "",
  isActive: set.isActive !== false,
  members: memberRows(set.members),
});
const setBody = (values: FormValues) => ({
  name: text(values.name),
  description: text(values.description) || null,
  isActive: values.isActive !== false,
});
/** The members only when they changed: sending them writes over every place that uses the set. */
const setChanges = (values: FormValues, set: FieldSet): Body<"updateFieldSet"> => {
  const members = membersOf(values.members);
  const were = membersOf(memberRows(set.members));
  return {
    ...setBody(values),
    ...(JSON.stringify(members) !== JSON.stringify(were) && { members }),
  };
};

const fieldSetForm: FormBinding<FieldSet> = {
  kind: "form",
  fields: {
    name: { name: "name", rules: { maxLength: 160 } },
    key: {
      name: "key",
      rules: { pattern: "^[a-z][a-z0-9_]*$", maxLength: 80 },
      errors: ["field_set.key_exists"],
      createOnly: true,
    },
    desc: { name: "description", rules: { maxLength: 500 } },
    active: { name: "isActive" },
    m: {
      name: "members",
      rules: { max: 50 },
      newRow: { type: "TEXT", required: false },
      columns: {
        key: { name: "key", ltr: true },
        label: { name: "label" },
        type: {
          name: "type",
          kind: "select",
          // One that came with another type keeps it, and has it to be read.
          options: (reading, about: FieldSet | undefined) =>
            [...new Set([...MEMBER_TYPES, ...(about?.members ?? []).map(({ type }) => type)])].map(
              (value) => ({ value, label: typeName(value, reading) }),
            ),
        },
        choices: { name: "choices" },
        required: { name: "required", kind: "check" },
      },
    },
  },
  initial: { isActive: true, members: [{ type: "TEXT", required: false }] },
  request: (values) => ({
    body: {
      key: text(values.key),
      ...setBody(values),
      members: membersOf(values.members),
    } satisfies Body<"createFieldSet">,
  }),
  edit: {
    source: thisSet,
    operation: updateFieldSet,
    name: ({ name, key }) => name ?? key ?? "",
    initial: setValues,
    request: (values, _page, set) => ({ body: setChanges(values, set) }),
    title: "edit-set",
    submit: "save",
    toast: "set-saved",
    asksAgain: { "field_set.member_has_values": "fieldSetForce" },
  },
};

const fieldSetForce: ConfirmDialogBinding<AskedAgain<FieldSet>> = {
  kind: "confirm",
  values: ({ reason }) => ({ reason }),
  request: ({ record, values }) => ({
    params: { id: record.id! },
    body: { ...setChanges(values, record), force: true } satisfies Body<"updateFieldSet">,
  }),
  after: (_answer, tools, { record }) => tools.go("fieldSet", { id: record.id! }),
};

/* ---- The page ----------------------------------------------------------- */

const byId = {
  kind: "confirm",
  request: ({ id }: { id?: string }) => ({ params: { id: id! } }),
} satisfies ConfirmDialogBinding<{ id?: string }>;

const move = (by: 1 | -1) => ({
  when: ({ order, fieldId }: AttachedRow) => order.at(by === -1 ? 0 : -1) !== fieldId,
  request: (row: AttachedRow) => ({
    body: { fieldIds: moved(row, by) } satisfies Body<"reorderContentTypeFields">,
  }),
});

export const binding: PageBinding = {
  recordName: ({ name, key }: ContentType | FieldSet) => name ?? key,
  views: {
    list,
    detail,
    form,
    settings,
    fields,
    fieldForm,
    fieldSets,
    fieldSet,
    fieldSetForm,
    saleRules: { kind: "custom", Component: SaleRules },
  },
  actions: {
    "deactivate-type": { when: ({ isActive }: ContentType) => isActive !== false },
    deactivate: { when: ({ isActive }: Field) => isActive !== false },
    "move-up": move(-1),
    "move-down": move(1),
  },
  dialogs: {
    attach,
    fieldHere,
    composedOff,
    detach: {
      kind: "confirm",
      request: ({ fieldId }: AttachedRow) => ({ params: { fieldId: fieldId! } }),
      answered: ({ orphanedValues }: Answer<"detachContentTypeField">) => ({
        count: orphanedValues,
      }),
    },
    deactivateType: {
      kind: "confirm",
      request: ({ id, version }: ContentType) => ({
        params: { id: id! },
        body: { isActive: false, version } satisfies Body<"updateContentType">,
      }),
    },
    deactivateField: byId,
    deleteField: byId,
    renameForce: saveAnyway,
    optionForce: saveAnyway,
    deleteFieldSet: {
      ...byId,
      after: (_answer, tools) => tools.go("fieldSets"),
    } satisfies ConfirmDialogBinding<FieldSet>,
    fieldSetForce,
    salePreview: { kind: "custom", Component: PreviewDialog },
  },
};
