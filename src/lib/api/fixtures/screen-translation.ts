import {
  approveTranslationReview,
  createGlossaryTerm,
  deleteGlossaryTerm,
  estimateBulkTranslation,
  getBulkTranslation,
  getTranslatableFields,
  getTranslationCoverage,
  getTranslationMemorySavings,
  getTranslationReview,
  importGlossaryTerms,
  listGlossaryTerms,
  listTranslatableTypes,
  listTranslationMemory,
  listTranslationReviews,
  rejectTranslationReview,
  saveTranslations,
  startBulkTranslation,
  updateGlossaryTerm,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";
import { specWords } from "./screen-spec-forms.ts";
import { TAXONOMY_NAMES } from "./screen-taxonomies.ts";

type Coverage = Answer<"getTranslationCoverage">;
type Translatable = Answer<"getTranslatableFields">;
type Field = Translatable["fields"][number];
type Waiting = Row<"listTranslationReviews", "entries">;
type Sheet = Answer<"getTranslationReview">;
type Term = Row<"listGlossaryTerms", "terms">;
type Unit = Row<"listTranslationMemory", "units">;
type Run = Answer<"getBulkTranslation">;
type Estimate = Answer<"estimateBulkTranslation">;

const SOURCE = "fa";
const LOCALES = ["fa", "en"];
const AT = "2026-06-18T08:00:00.000Z";

const text = (field: string, source: string, en?: string): Field => ({
  field,
  kind: "text",
  source,
  values: en ? { en } : {},
});

/**
 * What each kind has here. A kind that is not in it is one this instance has
 * not. All that the screen asks for are: a browser writes every refusal in its
 * console, which the browser tests hold to be empty.
 */
/** Records of other screens, whose words are translated on their own pages. */
const named = (names: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(names).map(([id, name]) => [id, [text("name", name), text("description", "")]]),
  );

const spec = specWords();
const said = (field: string, source: string, all: Record<string, Record<string, string>>): Field =>
  text(field, source, all.en?.[field]);
const namedIn = ({
  name,
  description,
  translations,
}: (typeof spec.specForm)[number] | (typeof spec.specGroup)[number]) => [
  said("name", name, translations),
  said("description", description ?? "", translations),
];

const RECORDS: Record<string, Record<string, Field[]>> = {
  taxonomy: named(TAXONOMY_NAMES.taxonomy),
  coupon: {
    cpn_81A: [text("description", "ده درصد تخفیف برای نخستین خرید")],
    cpn_81B: [text("description", "ارسال رایگان تا پایان هفته")],
    cpn_82A: [text("description", "تخفیف اعضا", "Members' discount")],
  },
  orderState: {
    ost_1: [text("name", "پرداخت‌شده", "Paid")],
    ost_2: [text("name", "آمادهٔ ارسال")],
  },
  term: {
    ...named(TAXONOMY_NAMES.term),
    term_cook: [text("name", "Cookware", "Pots and pans"), text("description", "")],
    trm_1: [text("name", "کفش", "Shoes"), text("description", "همهٔ کفش‌ها", "Every shoe")],
  },
  specForm: Object.fromEntries(spec.specForm.map((one) => [one.id, namedIn(one)])),
  specGroup: Object.fromEntries(spec.specGroup.map((one) => [one.id, namedIn(one)])),
  specKey: {
    ...Object.fromEntries(
      spec.specKey.map((one): [string, Field[]] => [
        one.id,
        [
          said("label", one.label, one.translations),
          said("unit", one.unit ?? "", one.translations),
          {
            field: "options",
            kind: "json-labels",
            source: Object.fromEntries(one.options.map((option) => [option, option])),
            values: { en: one.optionLabels.en ?? {} },
          },
        ],
      ]),
    ),
    spk_1: [
      text("label", "جنس"),
      text("unit", ""),
      {
        field: "options",
        kind: "json-labels",
        source: { "merino.wool": "پشم مرینوس", cotton: "پنبه" },
        values: { en: { cotton: "Cotton" } },
      },
    ],
  },
  contentType: {},
  contentField: {},
  form: {},
  formField: {},
  campaign: {},
  shippingMethod: {},
  currency: {},
  walletTopUpProduct: {},
  profileField: {
    pf_national_id: [text("label", "کد ملی", "National ID"), text("helpText", "")],
    pf_company_name: [
      text("label", "نام شرکت", "Company name"),
      text("helpText", "نام ثبت‌شدهٔ شرکت"),
    ],
    pf_birth_date: [text("label", "تاریخ تولد"), text("helpText", "")],
    pf_diet: [
      text("label", "نیاز غذایی", "Dietary needs"),
      text("helpText", ""),
      {
        field: "options",
        kind: "json-labels",
        source: { none: "ندارد", vegetarian: "گیاه‌خوار" },
        values: { en: { none: "None" } },
      },
    ],
    pf_customer_notes: [text("label", "یادداشت"), text("helpText", "")],
  },
  setting: {},
};
const TOO_LONG = 200;

const FIELDS: Sheet["fields"] = [
  {
    fieldPath: "summary",
    providerKey: "translator",
    sourceLocale: SOURCE,
    sourceText: "پیراهنی سبک برای روزهای گرم",
    machineText: "A light shirt for warm days",
    sourceChanged: false,
  },
  {
    fieldPath: "body#0",
    providerKey: "translator",
    sourceLocale: SOURCE,
    sourceText: "این پیراهن از پنبهٔ خالص دوخته شده است.",
    machineText: "This shirt is made of cotton.",
    sourceChanged: true,
  },
  {
    fieldPath: "seo.description",
    providerKey: "memory",
    sourceLocale: SOURCE,
    sourceText: "پیراهن پنبه‌ای",
    machineText: "Cotton shirt",
    sourceChanged: false,
  },
];

const waiting = (id: string, title: string, more: Partial<Waiting> = {}): Waiting => ({
  id,
  title,
  locale: "en",
  machineFields: FIELDS.length,
  providerKeys: ["translator", "memory"],
  updatedAt: AT,
  rejectedAt: null,
  rejectionReason: null,
  ...more,
});
const WAITING: Waiting[] = [
  waiting("ent_21", "Cotton shirt"),
  waiting("ent_22", "Summer sizes", { providerKeys: ["memory"] }),
  waiting("ent_23", "راهنمای شست‌وشو", {
    locale: "fa",
    providerKeys: ["assist"],
    rejectedAt: AT,
    rejectionReason: "The tone is too casual.",
  }),
];

const TERMS: Term[] = [
  { id: "gls_1", term: "merino", targets: { fa: "مرینوس" }, updatedAt: AT },
  { id: "gls_2", term: "Quarkino", targets: {}, updatedAt: AT },
  { id: "gls_3", term: "chino", targets: { fa: "چینو", farsi: "چینو" }, updatedAt: AT },
];

const UNITS: Unit[] = [
  {
    id: "tmu_1",
    sourceLocale: SOURCE,
    targetLocale: "en",
    context: "article:summary",
    sourceText: "ارسال رایگان",
    targetText: "Free delivery",
    approvedVia: "review",
    updatedAt: AT,
  },
  {
    id: "tmu_2",
    sourceLocale: SOURCE,
    targetLocale: "en",
    context: "product:body",
    sourceText: "پنبهٔ خالص",
    targetText: "Pure cotton",
    approvedVia: "human_edit",
    updatedAt: AT,
  },
];

const CURRENCY = "EUR";
const RUN: Run = {
  id: "blk_1",
  status: "RUNNING",
  createdAt: AT,
  currencyCode: CURRENCY,
  counts: { total: 4, completed: 1, partial: 1, failed: 1, pending: 1 },
  estimatedCostMinor: 82,
  estimatedAvoidedCostMinor: 5,
  estimatedUnits: 41_200,
  estimatedMemoryUnits: 2_300,
  quotedCostMinor: 82,
  quotedUnits: 41_200,
  usageUnits: 38_900,
  force: false,
  targetLocales: ["en"],
  jobs: [
    { id: "job_1", entryId: "ent_21", status: "COMPLETED" },
    { id: "job_2", entryId: "ent_22", status: "PARTIAL" },
    { id: "job_3", entryId: "ent_23", status: "FAILED" },
    { id: "job_4", entryId: "ent_24", status: "RUNNING" },
  ],
  skipped: [
    { entryId: "ent_25", reason: "published_needs_publish" },
    { entryId: "ent_26", reason: "already_running" },
  ],
};

const missing = () => refuse(404, "NOT_FOUND", "translation.entity_not_found", "Not found.");
const isIncomplete = ({ kind, source, values }: Field, locale: string) =>
  kind === "text" && typeof source === "string" && source !== "" && !values?.[locale];

export function translationAnswers(): FixtureAnswer[] {
  const records = structuredClone(RECORDS);
  let queue = [...WAITING];
  let terms = [...TERMS];
  let runs = [RUN];

  const view = (entityType: string, id: string): Translatable | null => {
    const fields = records[entityType]?.[id];
    return fields
      ? { entityType, id, defaultLocale: SOURCE, enabledLocales: LOCALES, fields }
      : null;
  };
  const taken = (word: unknown, own?: string) =>
    terms.some(({ id, term }) => term === word && id !== own);
  const exists = () =>
    refuse(409, "CONFLICT", "glossary.term_exists", "This term is in the glossary already.");
  const lost = () => refuse(404, "NOT_FOUND", "glossary.not_found", "This term is gone.");
  const priced = ({ entryIds, targetLocales }: Body<"estimateBulkTranslation">): Estimate => {
    // One of those chosen has its translation already, whichever it is.
    const [done, ...rest] = entryIds;
    const translatable = Math.max(1, rest.length);
    return {
      entries: entryIds.length,
      translatable,
      targetLocales: targetLocales ?? ["en"],
      skipped:
        done !== undefined && rest.length > 0
          ? [{ entryId: done, reason: "already_translated" }]
          : [],
      calls: translatable * (targetLocales ?? ["en"]).length,
      units: translatable * 4_000,
      memoryUnits: 300,
      currencyCode: CURRENCY,
      estimatedCostMinor: translatable * 8,
      estimatedAvoidedCostMinor: 1,
      providerConfigured: true,
    };
  };

  return [
    [
      listTranslatableTypes,
      () =>
        ok({
          locales: [
            { code: "en", name: "English", nativeName: "English", direction: "ltr", default: true },
            { code: "fa", name: "Persian", nativeName: "فارسی", direction: "rtl", default: false },
          ],
          types: [
            { entityType: "entry", translatedAs: "rows", fields: [] },
            ...Object.entries(records).map(([entityType, own]) => ({
              entityType,
              translatedAs: "fields",
              fields: (Object.values(own)[0] ?? []).map(({ field, kind }) => ({ field, kind })),
            })),
          ],
        }),
    ],
    [
      getTranslationCoverage,
      ({ query }) => {
        const { entityType = "", locale = "" } = query;
        const kept = records[entityType];
        if (!kept) {
          return refuse(
            404,
            "NOT_FOUND",
            "translation.entity_type_not_translatable",
            "This kind has nothing to translate.",
          );
        }
        const gaps = Object.entries(kept).flatMap(([id, fields]) => {
          const missingFields = fields
            .filter((field) => isIncomplete(field, locale))
            .map(({ field }) => field);
          return missingFields.length > 0 ? [{ id, missingFields }] : [];
        });
        const total = Object.keys(kept).length;
        return ok({
          entityType,
          locale,
          total,
          translated: total - gaps.length,
          missing: gaps.slice(0, Number(query.limit ?? 200)).map((gap) => ({ ...gap, name: null })),
        } satisfies Coverage);
      },
    ],
    [
      getTranslatableFields,
      ({ params }) => {
        const found = view(params.entityType!, params.id!);
        return found ? ok(found) : missing();
      },
    ],
    [
      saveTranslations,
      ({ params, body }) => {
        const found = view(params.entityType!, params.id!);
        if (!found) return missing();
        const { locale, values } = body as Body<"saveTranslations">;
        if (Object.values(values).some((one) => String(one).length > TOO_LONG)) {
          return {
            ok: false,
            status: 400,
            body: {
              error: {
                code: "VALIDATION_ERROR",
                key: "translation.value_too_long",
                message: "This text is too long.",
                fields: { value: "This text is too long." },
              },
            },
          };
        }
        const fields = found.fields.map((field) =>
          field.field in values
            ? { ...field, values: { ...field.values, [locale]: values[field.field] } }
            : field,
        );
        records[params.entityType!]![params.id!] = fields;
        return ok({ ...found, fields });
      },
    ],
    [listTranslationReviews, (request) => paged("entries", queue, request)],
    [
      getTranslationReview,
      ({ params }) => {
        const found = queue.find(({ id }) => id === params.id);
        return found
          ? ok({
              entryId: found.id,
              title: found.title,
              locale: found.locale,
              status: "DRAFT",
              version: found.updatedAt,
              rejectedAt: found.rejectedAt,
              rejectionReason: found.rejectionReason,
              fields: FIELDS,
            } satisfies Sheet)
          : missing();
      },
    ],
    [
      approveTranslationReview,
      ({ params }) => {
        if (!queue.some(({ id }) => id === params.id)) return missing();
        queue = queue.filter(({ id }) => id !== params.id);
        return ok({
          approved: FIELDS.length,
          learned: FIELDS.filter(({ sourceChanged }) => !sourceChanged).length,
        });
      },
    ],
    [
      rejectTranslationReview,
      ({ params }) =>
        queue.some(({ id }) => id === params.id) ? ok({ rejected: FIELDS.length }) : missing(),
    ],
    [listGlossaryTerms, (request) => paged("terms", terms, request)],
    [
      createGlossaryTerm,
      ({ body }) => {
        const { term, targets = {} } = body as Body<"createGlossaryTerm">;
        if (taken(term)) return exists();
        const made: Term = { id: `gls_${terms.length + 1}`, term, targets, updatedAt: AT };
        terms = [...terms, made];
        return ok({ term: made }, 201);
      },
    ],
    [
      importGlossaryTerms,
      ({ body }) => {
        const { rows } = body as Body<"importGlossaryTerms">;
        const updated = rows.filter(({ term }) => taken(term)).length;
        terms = [
          ...terms.filter(({ term }) => !rows.some((row) => row.term === term)),
          ...rows.map(({ term, targets = {} }, index) => ({
            id: `gls_i${index}`,
            term,
            targets,
            updatedAt: AT,
          })),
        ];
        return ok({ created: rows.length - updated, updated });
      },
    ],
    [
      updateGlossaryTerm,
      ({ params, body }) => {
        const found = terms.find(({ id }) => id === params.id);
        if (!found) return lost();
        const changes = body as Body<"updateGlossaryTerm">;
        if (taken(changes.term, found.id)) return exists();
        const changed: Term = { ...found, ...changes };
        terms = terms.map((one) => (one.id === found.id ? changed : one));
        return ok({ term: changed });
      },
    ],
    [
      deleteGlossaryTerm,
      ({ params }) => {
        if (!terms.some(({ id }) => id === params.id)) return lost();
        terms = terms.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
    [listTranslationMemory, (request) => paged("units", UNITS, request)],
    [
      getTranslationMemorySavings,
      ({ query }) =>
        ok({
          windowDays: Number(query.days ?? 30),
          serves: 23,
          unitsServed: 84_200,
          avoidedByCurrency: [{ currencyCode: CURRENCY, avoidedCostMinor: 168 }],
        } satisfies Answer<"getTranslationMemorySavings">),
    ],
    [estimateBulkTranslation, ({ body }) => ok(priced(body as Body<"estimateBulkTranslation">))],
    [
      startBulkTranslation,
      ({ body }) => {
        const asked = body as Body<"startBulkTranslation">;
        const estimate = priced(asked);
        if (
          asked.quotedCostMinor !== undefined &&
          asked.quotedCostMinor !== estimate.estimatedCostMinor
        ) {
          return refuse(
            409,
            "CONFLICT",
            "translation_bulk.quote_expired",
            "The price has changed since it was shown.",
          );
        }
        const id = `blk_${runs.length + 1}`;
        const jobs = estimate.translatable;
        runs = [
          ...runs,
          {
            ...RUN,
            id,
            status: "QUEUED",
            counts: { total: jobs, completed: 0, partial: 0, failed: 0, pending: jobs },
            usageUnits: 0,
            jobs: asked.entryIds
              .slice(-jobs)
              .map((entryId, index) => ({ id: `job_${id}_${index}`, entryId, status: "QUEUED" })),
          },
        ];
        return ok({ id, jobs, estimate }, 202);
      },
    ],
    [
      getBulkTranslation,
      ({ params }) => {
        const found = runs.find(({ id }) => id === params.id);
        return found ? ok(found) : missing();
      },
    ],
  ];
}
