import {
  getTermsDocument,
  listTermsDocuments,
  updateTermsDocumentVersion,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatNumber } from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";
import { toTranslations } from "@/lib/forms/translations";
import type {
  Chip,
  FieldBindings,
  FormBinding,
  ListBinding,
  PageBinding,
  PageParams,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";
import { fillPath } from "@/lib/pages/schema";

import { TextInForce } from "./Bodies";
import { config } from "./config";
import { DocumentFacts } from "./DocumentFacts";
import { DocumentHistory } from "./DocumentHistory";
import {
  draftIn,
  inForce,
  languagesOf,
  moment,
  movedOn,
  stateOf,
  upcoming,
  type Document,
  type Listed,
  type Version,
} from "./documents";
import { PublishChangedDialog, PublishDialog, PublishNeverDialog } from "./publish-dialogs";
import { TextDialog } from "./TextDialog";

/** Who is asked, as the list says it. */
const askedOf = (document: Listed, { words }: Reading): Chip[] => {
  const { isRequired, requiredAtRegistration } = document;
  const chips: Chip[] = [
    ...(isRequired ? [{ label: words("account-page"), tone: "info" as const }] : []),
    ...(requiredAtRegistration ? [{ label: words("sign-up"), tone: "progress" as const }] : []),
  ];
  return chips.length > 0 ? chips : [{ label: words("optional"), tone: "neutral" }];
};

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listTermsDocuments,
  rowId: ({ key }) => key!,
  rowName: ({ title, key }) => title || key!,
  rowParams: ({ key }) => ({ key: key! }),
  counts: [{ words: "count-total" }],
  filters: { created: { key: "created", range: true } },
  columns: {
    title: { value: ({ title, key }) => ({ title: title ?? "", subtitle: key }), sort: "title" },
    cur: {
      value: ({ currentVersion }, { words }) =>
        currentVersion
          ? { label: words("version", { n: currentVersion }), tone: "success" }
          : { label: words("no-version"), tone: "neutral" },
    },
    n: { value: ({ versionCount }) => versionCount },
    req: { value: askedOf },
    upd: { value: ({ updatedAt }) => updatedAt, sort: "updatedAt" },
  },
};

const versions: TableBlockBinding<Version> = {
  kind: "table",
  operation: getTermsDocument,
  pick: (document: Document) =>
    document.versions.toSorted((a, b) => (b.version ?? 0) - (a.version ?? 0)),
  rowId: ({ version }) => String(version),
  rowName: ({ version }, { words }) => words("version", { n: version ?? 0 }),
  rowParams: ({ version }) => ({ version: String(version) }),
  empty: "no-versions",
  columns: {
    v: {
      value: ({ version, state }, { words }) => ({
        title: words("version", { n: version ?? 0 }),
        subtitle: words(state === "draft" ? "editable" : "fixed"),
      }),
    },
    s: { value: stateOf },
    eff: {
      value: ({ effectiveAt }, { words }) => effectiveAt ?? { title: words("when-published") },
    },
    pub: { value: ({ publishedAt }) => publishedAt },
    loc: { value: languagesOf },
  },
};

const counted = (state: (version: Version) => boolean, tone: Chip["tone"]) => ({
  chip: ({ versions: all }: Document, { locale }: Reading): Chip => ({
    label: formatNumber(all.filter(state).length, { locale }),
    tone,
  }),
});

const detail: RecordBinding<Document> = {
  kind: "record",
  source: { operation: getTermsDocument },
  title: ({ title }) => title,
  subtitle: ({ key, versions: all }, { words }) => words("about", { key, count: all.length }),
  chips: ({ currentVersion, isRequired, requiredAtRegistration }, { words }) => [
    currentVersion
      ? { label: words("in-force", { n: currentVersion }), tone: "success" }
      : { label: words("nothing-in-force"), tone: "neutral" },
    ...(isRequired ? [{ label: words("on-account-page"), tone: "info" as const }] : []),
    ...(requiredAtRegistration ? [{ label: words("at-sign-up"), tone: "progress" as const }] : []),
  ],
  blocks: {
    callout: {
      kind: "callout",
      when: (document: Document) => upcoming(document) !== undefined,
      values: (document: Document, reading) => {
        const next = upcoming(document)!;
        return { n: next.version ?? 0, when: moment(next.effectiveAt, reading) };
      },
    },
    "versions.versions-newest-first": versions,
    "versions.document": { kind: "custom", Component: DocumentFacts, framed: true },
    "versions.taking-effect": {
      kind: "list",
      items: {
        draft: counted(({ state }) => state === "draft", "neutral"),
        scheduled: counted(({ state }) => state === "scheduled", "warning"),
        "in-force": counted(({ isCurrent }) => isCurrent === true, "success"),
      },
    },
    "text-in-force.text": { kind: "custom", Component: TextInForce },
    "history.timeline": { kind: "custom", Component: DocumentHistory },
  },
};

const text: FieldBindings = {
  bodies: { name: "bodies", config: () => ({ multiline: true, maxLength: 200_000 }) },
  effectiveAt: { name: "effectiveAt" },
};

/** An emptied box is a language the version is not in: the contract takes no empty text. */
const written = ({ bodies, effectiveAt }: FormValues) => ({
  bodies: Object.fromEntries(
    Object.entries(toTranslations(bodies)).filter(([, body]) => body.trim() !== ""),
  ),
  effectiveAt: (effectiveAt as string | null) || null,
});

const newVersion: FormBinding<Document> = {
  kind: "form",
  fields: text,
  from: () => ({ operation: getTermsDocument }),
  initialFrom: (document) => ({ bodies: (document && inForce(document)?.bodies) ?? {} }),
  request: (values) => ({ body: written(values) satisfies Body<"createTermsDocumentVersion"> }),
};

const version: FormBinding<Version> = {
  kind: "form",
  fields: text,
  edit: {
    source: {
      operation: getTermsDocument,
      // A published version has no page to be edited on.
      pick: ({ versions: all }: Document, page: PageParams) =>
        all.find((one) => String(one.version) === page.version && one.state === "draft"),
    },
    operation: updateTermsDocumentVersion,
    movedOn,
    name: ({ version: number }) => String(number),
    initial: ({ bodies, effectiveAt }) => ({ bodies, effectiveAt }),
    request: (values) => ({ body: written(values) satisfies Body<"updateTermsDocumentVersion"> }),
  },
};

const of = ({ key }: Pick<Listed, "key">) => ({ params: { key: key! } });
const isDraft = { when: ({ state }: Version) => state === "draft" };

export const binding: PageBinding = {
  views: { list, detail, newVersion, version },
  actions: {
    "edit-the-draft": isDraft,
    publish: isDraft,
    "continue-the-draft": {
      when: (document: Document) => draftIn(document) !== undefined,
      href: (document: Document, { key }) =>
        fillPath(config.views.version!.path, {
          key: key ?? document.key,
          version: String(draftIn(document)?.version),
        }),
    },
    "new-version": { when: (document: Document) => !document.versions || !draftIn(document) },
    "another-version": { when: (document: Document) => draftIn(document) !== undefined },
    "stop-asking-on-the-account-page": { when: ({ isRequired }: Document) => isRequired },
  },
  dialogs: {
    create: {
      kind: "form",
      fields: {
        key: {
          name: "key",
          rules: { minLength: 2, maxLength: 64, pattern: "^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$" },
        },
        title: { name: "title", rules: { maxLength: 200 } },
        isRequired: { name: "isRequired" },
        requiredAtRegistration: { name: "requiredAtRegistration" },
      },
      // What the server would take for a box nobody touched.
      initial: () => ({ isRequired: true, requiredAtRegistration: false }),
      request: (values) => ({ body: values as Body<"createTermsDocument"> }),
      after: ({ key }: Answer<"createTermsDocument">, tools) => tools.go("detail", { key }),
    },
    settings: {
      kind: "form",
      fields: {
        title: { name: "title", rules: { maxLength: 200 } },
        isRequired: { name: "isRequired" },
        requiredAtRegistration: { name: "requiredAtRegistration" },
      },
      initial: ({ title, isRequired, requiredAtRegistration }: Listed) => ({
        title,
        isRequired,
        requiredAtRegistration,
      }),
      request: (values, _page, document: Listed) => ({
        ...of(document),
        body: values as Body<"updateTermsDocument">,
      }),
    },
    notRequired: {
      kind: "confirm",
      request: (document: Document) => ({
        ...of(document),
        body: { isRequired: false } satisfies Body<"updateTermsDocument">,
      }),
    },
    publish: { kind: "custom", Component: PublishDialog },
    publishNever: { kind: "custom", Component: PublishNeverDialog },
    publishChanged: { kind: "custom", Component: PublishChangedDialog },
    text: { kind: "custom", Component: TextDialog },
  },
};
