import {
  acceptAssistAction,
  addEntryBlock,
  addEntryRow,
  applyEntryLayoutTemplate,
  arrangeEntryLayout,
  copyEntryRow,
  createEntry,
  createEntryTranslation,
  deleteEntry,
  deleteEntryPrice,
  discardAssistSuggestion,
  duplicateEntry,
  getEntry,
  getEntryInheritance,
  getEntrySpecs,
  getEntryTerms,
  getEntryTranslationCoverage,
  getEntryTranslationGroup,
  getEntryTranslationJob,
  getEntryVersion,
  getRecordHistory,
  linkEntryTranslation,
  listBulkActions,
  listEntries,
  listEntryPrices,
  listEntryRows,
  listEntryVersions,
  listIncomingEntryReferences,
  mintEntryPreviewToken,
  pinEntry,
  publishEntry,
  removeEntryBlock,
  removeEntryRow,
  reorderEntryRows,
  restoreEntry,
  revokeEntryPreviewTokens,
  rollbackEntryVersion,
  runAssistAction,
  runBulkAction,
  scheduleEntry,
  setEntryParent,
  setEntryPrice,
  setEntrySpecs,
  setEntryTerms,
  translateEntry,
  unlinkEntryTranslation,
  unpinEntry,
  unpublishEntry,
  updateEntry,
  updateEntryBlock,
  updateEntryRow,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer, type FixtureRequest } from "./screen-answers.ts";
import { PRODUCTS } from "./screen-inventory.ts";
import { termsById } from "./screen-taxonomies.ts";

type Entry = NonNullable<Answer<"getEntry">["entry"]>;
type Block = NonNullable<Entry["blocks"]>[number];
type LayoutRow = Answer<"listEntryRows">["rows"][number];
type Shape = LayoutRow["shape"];
type Price = Row<"listEntryPrices", "prices">;
type Version = NonNullable<Answer<"getEntryVersion">["version"]>;
type Specs = Answer<"getEntrySpecs">;
type Job = NonNullable<Answer<"getEntryTranslationJob">["job"]>;

const LOCALES = ["en", "fa"];
const MADE = "2026-06-10T09:00:00.000Z";
const PERSON = { id: "usr_negar", displayName: "Negar Ahmadi", avatarUrl: null, deleted: false };

const entry = (id: string, contentTypeId: string, title: string, more: Partial<Entry>): Entry => ({
  id,
  contentTypeId,
  title,
  slug: title.toLowerCase().replace(/\s+/g, "-"),
  locale: "en",
  status: "DRAFT",
  isTemplate: false,
  parentId: null,
  path: `/${title.toLowerCase().replace(/\s+/g, "-")}`,
  data: {},
  seo: null,
  sortOrder: 0,
  blocks: [],
  visibleToRoleIds: [],
  translationGroupId: `grp_${id}`,
  author: PERSON,
  authorId: PERSON.id,
  publishedAt: null,
  scheduledPublishAt: null,
  scheduledUnpublishAt: null,
  pinnedAt: null,
  pinnedOrder: null,
  pinnedUntil: null,
  deletedAt: null,
  createdAt: MADE,
  updatedAt: MADE,
  version: MADE,
  ...more,
});

const block = (id: string, heading: string, more: Partial<Block> = {}): Block => ({
  id,
  blockTypeId: "cty_6",
  data: { heading },
  sortOrder: 0,
  visibleFrom: null,
  visibleUntil: null,
  requiresEntitlement: null,
  ...more,
});

const ENTRIES: Entry[] = [
  entry("ent_1", "cty_5", "Spring collection", {
    status: "PUBLISHED",
    publishedAt: "2026-06-12T09:00:00.000Z",
    updatedAt: "2026-06-20T09:00:00.000Z",
    data: {
      summary: "What is new this spring, and how it was made.",
      cover: "med_1",
      body: "<p>Light cotton in five colours.</p>",
      tags: ["trm_2"],
      in_person: true,
      address: [{ city: "Vienna", street: "Ring 1", kind: "work" }],
      words: 5,
      price_cents: 1_300_000,
    },
    seo: { metaTitle: "Spring collection 2026", metaDescription: null },
    blocks: [
      block("blk_1", "Welcome to spring"),
      block("blk_2", "Members see it first", { requiresEntitlement: "early_access" }),
      block("blk_3", "Until the end of June", { visibleUntil: "2099-06-30T20:00:00.000Z" }),
    ],
  }),
  entry("ent_2", "cty_5", "Summer plans", {
    data: { summary: "What comes after spring.", related: "ent_1" },
    scheduledPublishAt: "2099-07-01T08:00:00.000Z",
  }),
  entry("ent_3", "cty_5", "مجموعهٔ بهار", {
    slug: "spring-collection-fa",
    locale: "fa",
    translationGroupId: "grp_ent_1",
    data: { summary: "تازه‌های این بهار." },
  }),
  entry("ent_5", "cty_5", "Opening hours", {
    status: "PUBLISHED",
    publishedAt: "2026-06-11T09:00:00.000Z",
    data: { summary: "When the shop is open." },
    pinnedAt: "2026-06-11T10:00:00.000Z",
    pinnedOrder: 1,
    pinnedUntil: "2099-09-01T08:00:00.000Z",
  }),
  entry("ent_4", "cty_5", "Interview template", {
    isTemplate: true,
    data: { summary: "Who, where and why." },
  }),
  entry("clothes", "cty_2", "Clothes", { status: "PUBLISHED", data: { title: "Clothes" } }),
  entry("ent_21", "cty_1", "Cotton shirt", {
    data: { title: "Cotton shirt", category: "clothes", colour: "blue", weight: 0.2 },
    visibleToRoleIds: ["role_support"],
  }),
  entry("ent_22", "cty_1", "Summer sizes", { data: { title: "Summer sizes" } }),
  entry("ent_23", "cty_1", "راهنمای شست‌وشو", {
    slug: "washing-guide",
    locale: "fa",
    data: { title: "راهنمای شست‌وشو" },
  }),
  entry("ent_31", "cty_5", "Winter sale", {
    data: { summary: "Over." },
    deletedAt: "2026-06-18T09:00:00.000Z",
  }),
];

const row = (
  id: string,
  shape: Shape,
  sortOrder: number,
  columns: string[][],
  parentBlockId: string | null = null,
): LayoutRow => ({
  id,
  shape,
  sortOrder,
  depth: parentBlockId ? 1 : 0,
  parentBlockId,
  columns: shape.split("-").map((width, index) => ({
    id: `${id}_col_${index + 1}`,
    sortOrder: index,
    width: Number(width),
    blockIds: columns[index] ?? [],
  })),
});
type Change = Row<"getRecordHistory", "changes">;
const changeOf = (id: string, occurredAt: string, changes: Change["changes"]): Change => ({
  id,
  batchId: `batch_${id}`,
  operation: "UPDATE",
  actor: PERSON,
  actorId: PERSON.id,
  actorKind: "ADMIN",
  occurredAt,
  changes,
});
const CHANGES: Change[] = [
  changeOf("chr_e2", "2026-06-20T09:00:00.000Z", [
    {
      field: "title",
      label: "Title",
      oldValue: "Spring",
      newValue: "Spring collection",
      truncated: false,
      valuesRecorded: true,
    },
  ]),
  changeOf("chr_e1", "2026-06-12T09:00:00.000Z", [
    {
      field: "status",
      label: "Status",
      oldValue: "DRAFT",
      newValue: "PUBLISHED",
      truncated: false,
      valuesRecorded: true,
    },
    {
      field: "seo",
      label: "Search and sharing",
      oldValue: null,
      newValue: null,
      truncated: false,
      valuesRecorded: false,
    },
  ]),
];

const LAYOUTS: Record<string, LayoutRow[]> = {
  ent_1: [row("row_1", "12", 0, [["blk_1"]]), row("row_2", "6-6", 1, [["blk_2"], ["blk_3"]])],
  ent_2: [row("row_9", "12", 0, [[]])],
};

const price = (id: string, currencyCode: string, amountMinor: number, more: Partial<Price> = {}) =>
  ({
    id,
    currencyCode,
    amountMinor,
    compareAtMinor: null,
    onSale: false,
    priceListId: null,
    productUnitId: null,
    validFrom: null,
    validTo: null,
    ...more,
  }) satisfies Price;
const PRICES: Record<string, Price[]> = {
  ent_1: [
    price("prc_1", "EUR", 4900, { compareAtMinor: 5900, onSale: true }),
    price("prc_2", "IRT", 1_250_000, { priceListId: "pl_wholesale" }),
  ],
};
type SpecForm = NonNullable<Specs["form"]>;
const specKey = (
  id: string,
  label: string,
  type: SpecForm["groups"][number]["keys"][number]["type"],
  more: Partial<SpecForm["groups"][number]["keys"][number]> = {},
) => ({
  id,
  key: id,
  label,
  type,
  unit: null,
  options: [],
  config: {},
  isActive: true,
  sortOrder: 0,
  ...more,
});
const SPEC_FORM: SpecForm = {
  id: "spf_1",
  key: "clothing",
  name: "Clothing",
  description: null,
  isActive: true,
  groups: [
    {
      id: "spg_1",
      name: "Fabric",
      description: null,
      isActive: true,
      sortOrder: 0,
      keys: [
        specKey("spk_1", "Material", "SELECT", { options: ["Cotton", "Wool"] }),
        specKey("spk_2", "Weight of the cloth", "NUMBER", { unit: "g/m²" }),
      ],
    },
    {
      id: "spg_2",
      name: "Care",
      description: null,
      isActive: true,
      sortOrder: 1,
      keys: [specKey("spk_3", "Machine wash", "BOOLEAN")],
    },
  ],
};
const SPECS: Specs = {
  formKey: "clothing",
  form: SPEC_FORM,
  values: { spk_1: "Cotton", spk_2: 180, spk_3: true },
  disabledGroupIds: [],
  disabledKeyIds: [],
  version: "2026-12-01T09:00:00.000Z",
};

/** What core offers each resource in bulk, as stage answers it. */
/** What the run takes for an action, as the server describes it. */
const paramsOf = (action: string) =>
  /_label$/.test(action)
    ? [
        {
          key: "label",
          type: "string",
          required: true,
          description: "The label's key.",
          values: null,
        },
      ]
    : action === "set_status"
      ? [
          {
            key: "status",
            type: "string",
            required: true,
            description: "The status's key.",
            values: null,
          },
        ]
      : action === "advance"
        ? [
            {
              key: "status",
              type: "string",
              required: true,
              description: "The key of the workflow state every selected order moves to.",
              values: ["handed_to_courier", "shipped", "out_for_delivery", "delivered"],
            },
          ]
        : [];

const IN_WORDS: Readonly<Record<string, string>> = {
  publish: "Publish",
  unpublish: "Unpublish",
  pin: "Pin",
  unpin: "Unpin",
  duplicate: "Duplicate",
  delete: "Delete",
  apply_label: "Apply label",
  remove_label: "Remove label",
};
const BULK: Record<string, Row<"listBulkActions", "actions">[]> = Object.fromEntries(
  Object.entries({
    entries: [
      "publish",
      "unpublish",
      "pin",
      "unpin",
      "duplicate",
      "delete",
      "apply_label",
      "remove_label",
    ],
    orders: ["advance"],
    media: ["delete"],
    coupons: ["delete"],
    cases: ["set_status", "apply_label", "remove_label"],
    submissions: ["mark_read", "mark_unread", "set_status"],
  }).map(([resource, actions]) => [
    resource,
    actions.map((action) => ({
      action,
      label: resource === "entries" ? (IN_WORDS[action] ?? action) : action,
      labelKey: null,
      params: paramsOf(action) as Row<"listBulkActions", "actions">["params"],
    })),
  ]),
);

/** Core refuses a label action without its label, and a status change without its status. */
const unasked = (action: string, params: Record<string, unknown> | undefined) =>
  (action === "apply_label" || action === "remove_label") && !params?.label
    ? refuse(400, "BAD_REQUEST", "label.bulk_requires_label", "A label action needs «label».")
    : action === "set_status" && !params?.status
      ? refuse(400, "BAD_REQUEST", "case.bulk_requires_status", "A status change needs «status».")
      : null;

/** Which entries carry a label, by its key. */
const LABELLED: Readonly<Record<string, readonly string[]>> = { phone_follow_up: ["ent_1"] };

const PINNED = "2026-06-21T09:00:00.000Z";
const UNPINNED = { pinnedAt: null, pinnedOrder: null, pinnedUntil: null };

const missing = () => refuse(404, "NOT_FOUND", "entry.not_found", "There is no such entry.");
const stale = () =>
  refuse(409, "CONFLICT", "layout.rearrangement_conflict", "The layout changed after you read it.");

export function entryAnswers(): FixtureAnswer[] {
  let entries = structuredClone(ENTRIES);
  const layouts = structuredClone(LAYOUTS);
  const prices = structuredClone(PRICES);
  const specs = new Map<string, Specs>([["ent_1", structuredClone(SPECS)]]);
  const terms: Record<string, string[]> = { ent_1: ["trm_2"], ent_2: ["trm_3"] };
  const versions = new Map<string, Version[]>();
  const jobs = new Map<string, Job>();
  let made = 0;

  const nextId = (prefix: string) => `${prefix}_new_${(made += 1)}`;
  const find = (id: string | undefined) => entries.find((one) => one.id === id);
  /** Every write moves the entry's own time on: it is what a second editor is told by. */
  const change = (id: string | undefined, by: (found: Entry) => Partial<Entry>) => {
    const found = find(id);
    if (!found) return undefined;
    made += 1;
    const at = new Date(Date.parse(found.updatedAt!) + made * 1000).toISOString();
    const next: Entry = {
      ...found,
      ...by(found),
      updatedAt: at,
      version: at,
    };
    entries = entries.map((one) => (one.id === id ? next : one));
    return next;
  };
  const changed = (id: string | undefined, by: (found: Entry) => Partial<Entry>) => {
    const next = change(id, by);
    return next ? ok({ entry: next }) : missing();
  };
  /** A pin is on every language of a page at once. */
  const everyLanguage = (found: Entry, pin: Partial<Entry>) => {
    const own = entries.filter(
      ({ translationGroupId }) => translationGroupId === found.translationGroupId,
    );
    entries = entries.map((one) => (own.includes(one) ? { ...one, ...pin } : one));
    return own.length;
  };
  const slugTaken = (slug: string | undefined, locale: string | undefined, except?: string) =>
    entries.some((one) => one.slug === slug && one.locale === locale && one.id !== except);
  const taken = () => refuse(409, "CONFLICT", "entry.slug_exists", "This slug is taken.");

  /** The history begins with what the entry was before anybody touched it here. */
  const versionsOf = (id: string): Version[] => {
    const found = find(id);
    if (!found) return [];
    const kept = versions.get(id);
    if (kept) return kept;
    const at = (
      versionNumber: number,
      event: Version["event"],
      more: Partial<Version>,
    ): Version => ({
      id: `${id}_v${versionNumber}`,
      versionNumber,
      event,
      title: found.title!,
      slug: found.slug!,
      status: found.status!,
      locale: found.locale,
      sortOrder: found.sortOrder,
      seo: found.seo,
      data: found.data ?? {},
      createdAt: MADE,
      createdBy: PERSON,
      createdById: PERSON.id,
      ...more,
    });
    const first = [
      at(2, "PUBLISH", { createdAt: "2026-06-12T09:00:00.000Z" }),
      at(1, "SAVE", {
        status: "DRAFT",
        title: `${found.title} (first draft)`,
        data: { ...found.data, summary: "To be written." },
      }),
    ];
    versions.set(id, first);
    return first;
  };

  const pointingAt = (id: string) =>
    entries.flatMap((from) =>
      from.deletedAt
        ? []
        : Object.entries(from.data ?? {})
            .filter(([, value]) => value === id)
            .map(([fieldKey]) => ({
              fromEntryId: from.id,
              fromTitle: from.title,
              fromSlug: from.slug,
              fromStatus: from.status,
              fieldKey,
            })),
    );

  const groupOf = (found: Entry): Answer<"getEntryTranslationGroup"> => {
    const own = entries.filter(
      ({ translationGroupId, deletedAt }) =>
        translationGroupId === found.translationGroupId && !deletedAt,
    );
    return {
      groupId: found.translationGroupId,
      entries: own.map(({ id, locale, slug, status, title, updatedAt }) => ({
        id,
        locale,
        slug,
        status,
        title,
        updatedAt,
      })),
      missingLocales: LOCALES.filter((locale) => own.every((one) => one.locale !== locale)),
    };
  };
  const withEntry =
    (answer: (found: Entry, request: FixtureRequest) => ReturnType<typeof ok>) =>
    (request: FixtureRequest) => {
      const found = find(request.params.id);
      return found ? answer(found, request) : missing();
    };

  const layoutOf = (found: Entry) => ({
    rows: layouts[found.id!] ?? [],
    version: found.updatedAt!,
  });
  /** Writes the rows, which moves the entry's own version on. */
  const lay = (found: Entry, rows: LayoutRow[]) => {
    layouts[found.id!] = rows;
    return layoutOf(change(found.id, () => ({}))!);
  };
  const withoutBlock = (rows: LayoutRow[], blockId: string) =>
    rows.map((one) => ({
      ...one,
      columns: one.columns.map((column) => ({
        ...column,
        blockIds: column.blockIds.filter((id) => id !== blockId),
      })),
    }));

  const copyOf = (found: Entry, more: Partial<Entry>): Entry => {
    const id = nextId("ent");
    return {
      ...found,
      id,
      status: "DRAFT",
      publishedAt: null,
      scheduledPublishAt: null,
      scheduledUnpublishAt: null,
      isTemplate: false,
      blocks: [],
      translationGroupId: `grp_${id}`,
      ...more,
    };
  };

  return [
    [
      listEntries,
      (request) => {
        const {
          contentTypeId,
          status,
          isTemplate,
          deleted,
          ids,
          createdBy,
          locale,
          schedule,
          label,
        } = request.query;
        const rows = entries.filter(
          (one) =>
            (deleted === "only") === Boolean(one.deletedAt) &&
            (!contentTypeId || one.contentTypeId === contentTypeId) &&
            (!status || one.status === status) &&
            (!isTemplate || String(one.isTemplate) === isTemplate) &&
            (!createdBy || one.authorId === createdBy) &&
            (!locale || one.locale === locale) &&
            (schedule !== "publish" || Boolean(one.scheduledPublishAt)) &&
            (schedule !== "unpublish" || Boolean(one.scheduledUnpublishAt)) &&
            (!label || (LABELLED[label] ?? []).includes(one.id!)) &&
            (!ids || ids.split(",").includes(one.id!)),
        );
        return paged("entries", rows, request);
      },
    ],
    [
      createEntry,
      ({ body }) => {
        const asked = body as Body<"createEntry">;
        if (slugTaken(asked.slug, asked.locale)) return taken();
        const { translationOf: _translationOf, ...own } = asked;
        const next = entry(nextId("ent"), asked.contentTypeId, asked.title, {
          ...own,
          seo: (asked.seo ?? null) as Entry["seo"],
        });
        entries = [next, ...entries];
        return ok({ entry: next }, 201);
      },
    ],
    [
      getEntry,
      (request) => {
        const { id = "" } = request.params;
        const product = PRODUCTS[id];
        return product
          ? ok({ entry: entry(id, "cty_1", product, {}) })
          : withEntry((found) => ok({ entry: found }))(request);
      },
    ],
    [
      getEntryTerms,
      withEntry(({ id }) => {
        const termIds = terms[id!] ?? [];
        // One of the samples has a term of a vocabulary this operator may not read.
        return ok({ termIds, terms: termsById(termIds), hasWithheld: id === "ent_2" });
      }),
    ],
    [
      setEntryTerms,
      withEntry(({ id }, { body }) => {
        const { termIds } = body as Body<"setEntryTerms">;
        terms[id!] = [...termIds];
        return ok({ termIds });
      }),
    ],
    [
      updateEntry,
      withEntry((found, { body }) => {
        const { version, ...asked } = body as Body<"updateEntry">;
        if (version !== undefined && version !== found.version) {
          return refuse(
            409,
            "CONFLICT",
            "common.changed_since_read",
            "Somebody saved this after you opened it. Read it again.",
          );
        }
        if (asked.slug && slugTaken(asked.slug, found.locale, found.id)) return taken();
        return changed(found.id, () => asked as Partial<Entry>);
      }),
    ],
    [
      deleteEntry,
      withEntry((found) => {
        if (pointingAt(found.id!).length > 0) {
          return refuse(
            409,
            "CONFLICT",
            "reference.has_incoming",
            "Other entries still point to this one.",
          );
        }
        change(found.id, () => ({ deletedAt: "2026-06-21T09:00:00.000Z" }));
        return ok({ reparented: 0 });
      }),
    ],
    [
      restoreEntry,
      withEntry(({ id }) =>
        ok({
          entry: change(id, () => ({
            deletedAt: null,
            status: "DRAFT",
            scheduledPublishAt: null,
            scheduledUnpublishAt: null,
          }))!,
          renamed: {},
          reparented: null,
          translationDetached: false,
        } satisfies Answer<"restoreEntry">),
      ),
    ],
    [
      publishEntry,
      ({ params }) =>
        changed(params.id, ({ publishedAt }) => ({
          status: "PUBLISHED",
          publishedAt: publishedAt ?? "2026-06-21T09:00:00.000Z",
          scheduledPublishAt: null,
        })),
    ],
    [
      unpublishEntry,
      ({ params }) => changed(params.id, () => ({ status: "DRAFT", scheduledUnpublishAt: null })),
    ],
    [
      scheduleEntry,
      ({ params, body }) => {
        const { publishAt, unpublishAt } = body as Body<"scheduleEntry">;
        if (publishAt && Date.parse(publishAt) < Date.now()) {
          return refuse(
            400,
            "VALIDATION_ERROR",
            "entry.schedule_must_be_future",
            "The time has to be in the future.",
          );
        }
        return changed(params.id, () => ({
          ...(publishAt !== undefined && { scheduledPublishAt: publishAt }),
          ...(unpublishAt !== undefined && { scheduledUnpublishAt: unpublishAt }),
        }));
      },
    ],
    [
      pinEntry,
      withEntry((found, { body }) => {
        const { order = 0, until = null } = body as Body<"pinEntry">;
        const at = { pinnedAt: PINNED, pinnedOrder: order, pinnedUntil: until };
        return ok({ affected: everyLanguage(found, at), ...at });
      }),
    ],
    [
      unpinEntry,
      withEntry((found) => ok({ affected: everyLanguage(found, UNPINNED), ...UNPINNED })),
    ],
    [
      setEntryParent,
      withEntry((found, { body }) => {
        const { parentId } = body as { parentId?: string | null };
        if (parentId === undefined) {
          return refuse(400, "VALIDATION_ERROR", "validation.failed", "Choose a parent.");
        }
        return ok({
          depth: parentId ? 1 : 0,
          moved: 1,
          path: `${parentId ? `/${find(parentId)?.slug}` : ""}/${found.slug}`,
          redirects: 1,
        });
      }),
    ],
    [
      duplicateEntry,
      withEntry((found, { body }) => {
        const { count = 1, slug, title } = body as Body<"duplicateEntry">;
        if (slug && slugTaken(slug, found.locale)) return taken();
        const copies = Array.from({ length: count }, (_, index) =>
          copyOf(found, {
            title: title ?? `${found.title} (copy)`,
            slug: slug ?? `${found.slug}-copy-${index + 1}`,
          }),
        );
        entries = [...copies, ...entries];
        return ok({ entries: copies, children: { copied: 0, depth: 0, rule: "excluded" } }, 201);
      }),
    ],
    [
      mintEntryPreviewToken,
      withEntry((found) => {
        const token = `preview-${found.id}-${(made += 1)}`;
        return ok(
          { token, expiresInSeconds: 900, url: `https://shop.example.com/preview?token=${token}` },
          201,
        );
      }),
    ],
    [revokeEntryPreviewTokens, withEntry(() => ok({ generation: 2 }))],
    [
      getEntryInheritance,
      withEntry(({ data = {} }) => {
        const above = find(data.related as string | undefined)?.data ?? {};
        return ok({ own: data, inherited: above, effective: { ...above, ...data } });
      }),
    ],
    [listIncomingEntryReferences, withEntry((found) => ok({ references: pointingAt(found.id!) }))],

    /* ---- Versions --------------------------------------------------------- */
    [
      listEntryVersions,
      withEntry((found, request) =>
        paged(
          "versions",
          versionsOf(found.id!).map(
            ({ data: _data, seo: _seo, locale: _locale, sortOrder: _sortOrder, ...own }) => own,
          ),
          request,
        ),
      ),
    ],
    [
      getEntryVersion,
      withEntry((found, { params }) => {
        const version = versionsOf(found.id!).find(({ id }) => id === params.versionId);
        return version ? ok({ version }) : missing();
      }),
    ],
    [
      rollbackEntryVersion,
      withEntry((found, { params }) => {
        const version = versionsOf(found.id!).find(({ id }) => id === params.versionId);
        if (!version) return missing();
        const { title, slug, data, seo } = version;
        return changed(found.id, () => ({
          title,
          slug,
          data,
          seo,
          status: "DRAFT",
          scheduledPublishAt: null,
          scheduledUnpublishAt: null,
        }));
      }),
    ],

    /* ---- The layout ------------------------------------------------------- */
    [listEntryRows, withEntry((found) => ok(layoutOf(found)))],
    [
      addEntryRow,
      withEntry((found, { body }) => {
        const { shape, parentBlockId = null } = body as Body<"addEntryRow">;
        const rows = layouts[found.id!] ?? [];
        const next = row(nextId("row"), shape, rows.length, [], parentBlockId);
        lay(found, [...rows, next]);
        return ok({ row: next }, 201);
      }),
    ],
    [
      updateEntryRow,
      withEntry((found, { params, body }) => {
        const { shape } = body as Body<"updateEntryRow">;
        const rows = layouts[found.id!] ?? [];
        const old = rows.find(({ id }) => id === params.rowId);
        if (!old) return missing();
        const kept = shape.split("-").length;
        if (old.columns.slice(kept).some(({ blockIds }) => blockIds.length > 0)) {
          return refuse(
            400,
            "VALIDATION_ERROR",
            "layout.reshape_would_discard_blocks",
            "A column that would go still has blocks.",
          );
        }
        const next = row(
          old.id,
          shape,
          old.sortOrder,
          old.columns.map(({ blockIds }) => blockIds),
          old.parentBlockId,
        );
        lay(
          found,
          rows.map((one) => (one.id === old.id ? next : one)),
        );
        return ok({ row: next });
      }),
    ],
    [
      removeEntryRow,
      withEntry((found, { params, query }) => {
        const rows = layouts[found.id!] ?? [];
        const old = rows.find(({ id }) => id === params.rowId);
        if (!old) return missing();
        if (query.force !== "true" && old.columns.some(({ blockIds }) => blockIds.length > 0)) {
          return refuse(409, "CONFLICT", "layout.row_not_empty", "The row still has blocks.");
        }
        lay(
          found,
          rows.filter(({ id }) => id !== old.id),
        );
        return ok(null, 204);
      }),
    ],
    [
      reorderEntryRows,
      withEntry((found, { body }) => {
        const { rowIds, expectedVersion } = body as Body<"reorderEntryRows">;
        if (expectedVersion !== found.updatedAt) return stale();
        return ok(
          lay(
            found,
            (layouts[found.id!] ?? []).map((one) =>
              rowIds.includes(one.id) ? { ...one, sortOrder: rowIds.indexOf(one.id) } : one,
            ),
          ),
        );
      }),
    ],
    [
      arrangeEntryLayout,
      withEntry((found, { body }) => {
        const { columns, expectedVersion } = body as Body<"arrangeEntryLayout">;
        if (expectedVersion !== found.updatedAt) return stale();
        const sent = new Map(columns.map(({ columnId, blockIds }) => [columnId, blockIds]));
        return ok(
          lay(
            found,
            (layouts[found.id!] ?? []).map((one) => ({
              ...one,
              columns: one.columns.map((column) => ({
                ...column,
                blockIds: sent.get(column.id) ?? column.blockIds,
              })),
            })),
          ),
        );
      }),
    ],
    [
      copyEntryRow,
      withEntry((found, { body }) => {
        const { sourceRowId, version } = body as Body<"copyEntryRow">;
        if (version !== found.updatedAt) return stale();
        const from = Object.values(layouts)
          .flat()
          .find(({ id }) => id === sourceRowId);
        if (!from) return missing();
        const rows = layouts[found.id!] ?? [];
        const next = row(nextId("row"), from.shape, rows.length, []);
        lay(found, [...rows, next]);
        return ok({ rowId: next.id, rowsCreated: 1, blocksCreated: 0 }, 201);
      }),
    ],
    [
      addEntryBlock,
      withEntry((found, { body }) => {
        const { columnId, ...asked } = body as Body<"addEntryBlock">;
        const added = { ...block(nextId("blk"), ""), ...asked } as Block;
        const rows = layouts[found.id!] ?? [];
        layouts[found.id!] = columnId
          ? rows.map((one) => ({
              ...one,
              columns: one.columns.map((column) =>
                column.id === columnId
                  ? { ...column, blockIds: [...column.blockIds, added.id!] }
                  : column,
              ),
            }))
          : [...rows, row(nextId("row"), "12", rows.length, [[added.id!]])];
        return changed(found.id, ({ blocks = [] }) => ({ blocks: [...blocks, added] }));
      }),
    ],
    [
      updateEntryBlock,
      withEntry((found, { params, body }) => {
        if (!found.blocks?.some(({ id }) => id === params.blockId)) return missing();
        return changed(found.id, ({ blocks = [] }) => ({
          blocks: blocks.map((one) =>
            one.id === params.blockId
              ? ({ ...one, ...(body as Body<"updateEntryBlock">) } as Block)
              : one,
          ),
        }));
      }),
    ],
    [
      removeEntryBlock,
      withEntry((found, { params }) => {
        if (!found.blocks?.some(({ id }) => id === params.blockId)) return missing();
        layouts[found.id!] = withoutBlock(layouts[found.id!] ?? [], params.blockId!);
        return changed(found.id, ({ blocks = [] }) => ({
          blocks: blocks.filter(({ id }) => id !== params.blockId),
        }));
      }),
    ],
    [
      applyEntryLayoutTemplate,
      withEntry((found, { body }) => {
        const { mode = "append" } = body as Body<"applyEntryLayoutTemplate">;
        const rows = layouts[found.id!] ?? [];
        const kept = mode === "replace" ? [] : rows;
        lay(found, [...kept, row(nextId("row"), "8-4", kept.length, [])]);
        return ok({
          applied: {
            mode,
            rowsCreated: 1,
            blocksCreated: 0,
            replacedRows: rows.length - kept.length,
            replacedBlocks: 0,
          },
        });
      }),
    ],

    /* ---- Specs and prices ------------------------------------------------- */
    [
      getEntrySpecs,
      withEntry(({ id, contentTypeId }) =>
        ok(
          specs.get(id!) ?? {
            ...SPECS,
            ...(contentTypeId !== "cty_5" && { form: null, formKey: null }),
            values: {},
          },
        ),
      ),
    ],
    [
      setEntrySpecs,
      withEntry(({ id }, { body }) => {
        const {
          values = {},
          disabledGroupIds = [],
          disabledKeyIds = [],
        } = body as Body<"setEntrySpecs">;
        const next: Specs = {
          ...SPECS,
          values: values as Specs["values"],
          disabledGroupIds,
          disabledKeyIds,
        };
        specs.set(id!, next);
        return ok(next);
      }),
    ],
    [
      listEntryPrices,
      withEntry((found, request) => {
        const listed = paged("prices", prices[found.id!] ?? [], request);
        return ok({
          ...(listed.body as object),
          base: { amountMinor: 1_250_000, compareAtMinor: null },
        });
      }),
    ],
    [
      setEntryPrice,
      withEntry((found, { body }) => {
        const asked = body as Body<"setEntryPrice">;
        const own = prices[found.id!] ?? [];
        const old = own.find(
          ({ currencyCode, priceListId }) =>
            currencyCode === asked.currencyCode &&
            (priceListId ?? null) === (asked.priceListId ?? null),
        );
        const next = price(old?.id ?? nextId("prc"), asked.currencyCode, asked.amountMinor, {
          ...asked,
          onSale: (asked.compareAtMinor ?? 0) > asked.amountMinor,
        });
        prices[found.id!] = [...own.filter(({ id }) => id !== next.id), next];
        return ok({ price: next });
      }),
    ],
    [
      deleteEntryPrice,
      withEntry((found, { params }) => {
        const own = prices[found.id!] ?? [];
        if (!own.some(({ id }) => id === params.priceId)) return missing();
        prices[found.id!] = own.filter(({ id }) => id !== params.priceId);
        return ok(null, 204);
      }),
    ],

    /* ---- Translations ----------------------------------------------------- */
    [getEntryTranslationGroup, withEntry((found) => ok(groupOf(found)))],
    [
      getEntryTranslationCoverage,
      withEntry((found) => {
        const { entries: own = [], missingLocales = [] } = groupOf(found);
        const others = own.filter(({ id }) => id !== found.id);
        return ok({
          entryId: found.id,
          groupId: found.translationGroupId,
          sourceLocale: found.locale,
          sourceRevision: 3,
          covered: 0,
          stale: others.length,
          missing: missingLocales.length,
          locales: [
            ...others.map(({ id, locale }) => ({
              locale,
              entryId: id,
              state: "stale" as const,
              staleFields: ["summary"],
              machineFields: [],
              humanAuthored: false,
              reviewNeeded: true,
            })),
            ...missingLocales.map((locale) => ({
              locale,
              entryId: null,
              state: "missing" as const,
              staleFields: [],
              machineFields: [],
              humanAuthored: false,
              reviewNeeded: false,
            })),
          ],
        } satisfies Answer<"getEntryTranslationCoverage">);
      }),
    ],
    [
      createEntryTranslation,
      withEntry((found, { body }) => {
        const { locale, mode, slug } = body as Body<"createEntryTranslation">;
        if (!groupOf(found).missingLocales?.includes(locale)) {
          return refuse(
            409,
            "CONFLICT",
            "entry.translation_locale_exists",
            "There is a translation in this language already.",
          );
        }
        const next = copyOf(found, {
          locale,
          slug: slug ?? `${found.slug}-${locale}`,
          data: mode === "blank" ? {} : found.data,
          translationGroupId: found.translationGroupId,
        });
        entries = [next, ...entries];
        return ok({ entry: next }, 201);
      }),
    ],
    [
      linkEntryTranslation,
      withEntry((found, { body }) => {
        const other = find((body as Body<"linkEntryTranslation">).targetEntryId);
        if (!other) return missing();
        if (other.contentTypeId !== found.contentTypeId) {
          return refuse(
            400,
            "VALIDATION_ERROR",
            "entry.translation_type_mismatch",
            "The two are not of one type.",
          );
        }
        change(other.id, () => ({ translationGroupId: found.translationGroupId }));
        return ok(groupOf(found));
      }),
    ],
    [
      unlinkEntryTranslation,
      ({ params }) => changed(params.id, ({ id }) => ({ translationGroupId: `grp_${id}_alone` })),
    ],
    [
      translateEntry,
      withEntry((found, { body }) => {
        const { targetLocales, force = false, only = [] } = body as Body<"translateEntry">;
        const locales = targetLocales?.length
          ? targetLocales
          : (groupOf(found).missingLocales ?? []);
        if (locales.length === 0) {
          return refuse(
            400,
            "VALIDATION_ERROR",
            "translation_job.no_targets",
            "There is no language to translate into.",
          );
        }
        const job: Job = {
          id: nextId("job"),
          entryId: found.id,
          status: "QUEUED",
          sourceLocale: found.locale,
          targetLocales: locales,
          onlyFields: only,
          force,
          results: [],
          usageUnits: 0,
          createdAt: "2026-06-21T09:00:00.000Z",
          finishedAt: null,
        };
        jobs.set(job.id!, job);
        return ok({ job }, 202);
      }),
    ],
    [
      getEntryTranslationJob,
      ({ params }) => {
        const job = jobs.get(params.jobId!);
        if (!job) return missing();
        // Done by the second time it is asked about.
        jobs.set(job.id!, {
          ...job,
          status: "PARTIAL",
          usageUnits: 420,
          finishedAt: "2026-06-21T09:01:00.000Z",
          results: job.targetLocales!.flatMap((locale) => [
            { locale, path: "summary", ok: true, errorClass: null },
            { locale, path: "body", ok: false, errorClass: "rate_limited" },
          ]),
        });
        return ok({ job });
      },
    ],

    /* ---- The assistant, and what was changed ---------------------------- */
    [
      runAssistAction,
      ({ params, body }) => {
        const { entryId } = body as Body<"runAssistAction">;
        if (!find(entryId)) return missing();
        made += 1;
        return ok({
          suggestion: {
            action: params.action,
            outputField: "summary",
            suggestions: [
              "Light cotton for spring, in five colours.",
              "Five colours of light cotton, new this spring.",
            ],
            sentFields: ["title", "body"],
            omitted: [],
            truncated: false,
            providerKey: "sample",
            usageId: `use_${made}`,
          },
        });
      },
    ],
    [
      acceptAssistAction,
      ({ body }) => {
        const { entryId, value } = body as Body<"acceptAssistAction">;
        const found = find(entryId);
        if (!found) return missing();
        const unpublished = found.status === "PUBLISHED";
        change(entryId, ({ data }) => ({
          data: { ...data, summary: value },
          status: "DRAFT",
        }));
        return ok({ accepted: { entryId, fieldPath: "summary", unpublished } });
      },
    ],
    [discardAssistSuggestion, () => ok({ verdict: "discarded" })],
    [
      { ...getRecordHistory, path: "/admin/history/entry/{targetId}" },
      (request) => paged("changes", request.params.targetId === "ent_1" ? CHANGES : [], request),
    ],

    /* ---- Many at once ----------------------------------------------------- */
    [listBulkActions, ({ params }) => ok({ actions: BULK[String(params.resource)] ?? [] })],
    [
      runBulkAction,
      ({ params, body }) => {
        const { action, ids, dryRun = false, params: given } = body as Body<"runBulkAction">;
        const refused = unasked(action, given);
        if (refused) return refused;
        // Another resource's records are not entries: each is taken as done.
        if (params.resource !== "entries") {
          const results = ids.map((id) => ({ id, ok: true }));
          return ok({
            action,
            resource: params.resource,
            dryRun,
            processed: results.length,
            failed: 0,
            succeeded: results.length,
            results,
          });
        }
        const results = ids.map((id) => {
          const found = find(id);
          const refused =
            action === "delete" && pointingAt(id).length > 0
              ? { errorKey: "reference.has_incoming", error: "Other entries point to it." }
              : !found
                ? { errorKey: "entry.not_found", error: "There is no such entry." }
                : null;
          if (refused) return { id, ok: false, ...refused };
          if (!dryRun) {
            change(id, () =>
              action === "publish"
                ? { status: "PUBLISHED" }
                : action === "unpublish"
                  ? { status: "DRAFT" }
                  : action === "delete"
                    ? { deletedAt: "2026-06-21T09:00:00.000Z" }
                    : {},
            );
          }
          return { id, ok: true };
        });
        const failed = results.filter((one) => !one.ok).length;
        return ok({
          action,
          resource: params.resource,
          dryRun,
          processed: results.length,
          failed,
          succeeded: results.length - failed,
          results,
        });
      },
    ],
  ];
}
