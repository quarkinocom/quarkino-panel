import {
  getUploadPolicy,
  listUploadPolicies,
  updateUploadPolicy,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatBytes, formatList, formatNumber, toLatinDigits } from "@/lib/format";
import { toPairs } from "@/lib/forms/key-value";
import { toRange } from "@/lib/forms/range";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  FieldBindings,
  FormBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";
import { isBlankRow, type RowValue } from "@/lib/pages/rows-field";

import { SimulateDialog } from "./SimulateDialog";

type Policy = Row<"listUploadPolicies", "policies">;
type Limits = Omit<Body<"createUploadPolicy">, "key">;
type Rendition = NonNullable<Policy["renditionSet"]>[string] & { name: string };

/** The one the address names. */
const thisPolicy = {
  operation: getUploadPolicy,
  pick: (answer: Answer<"getUploadPolicy">) => answer.policy,
};

/**
 * The policies every install is seeded with, by key and the English name the seed
 * gives them. One an operator renamed, or added, keeps the name it was given.
 */
const SEEDED: Readonly<Record<string, string>> = {
  default: "Default",
  form_file: "Form file upload",
  import_file: "Import file",
  claim_evidence: "Return evidence",
  payment_receipt: "Payment receipt",
  ugc_attachment: "Public-post attachment",
};

/** Its name, in the operator's language where the panel knows the seeded one. */
const nameOf = (policy: Policy, reading?: Reading) => {
  const seeded = policy.key && SEEDED[policy.key] === policy.name;
  if (seeded && reading) return reading.words(`policy.${policy.key}`);
  return policy.displayTitle || policy.name || policy.key || "";
};
const kinds = (policy: Policy, { words }: Reading): Chip[] =>
  (policy.allowedKinds ?? []).map((kind) => ({ label: words(`kind.${kind}`), tone: "info" }));
/** An empty list of rules refuses nothing. */
const listed = (entries: readonly string[] | undefined, { words }: Reading) =>
  entries?.length ? entries.join(", ") : words("any");

const list: ListBinding<Policy> = {
  kind: "list",
  operation: listUploadPolicies,
  rowId: (policy) => policy.id!,
  rowName: nameOf,
  rowParams: ({ id }) => ({ id: id! }),
  counts: [{ words: "count-total" }],
  columns: {
    n: {
      value: (policy, reading) => ({
        title: nameOf(policy, reading),
        subtitle: policy.isSystem ? reading.words("system") : null,
      }),
    },
    k: { value: (policy) => policy.key },
    kinds: { value: kinds },
    max: { value: ({ maxBytes }, { locale }) => formatBytes(maxBytes, { locale }) },
    priv: { value: (policy) => policy.isPrivate },
    used: { value: (policy) => policy.assetCount },
  },
};

const renditions: TableBlockBinding<Rendition> = {
  kind: "table",
  operation: getUploadPolicy,
  pick: (answer: Answer<"getUploadPolicy">) =>
    Object.entries(answer.policy?.renditionSet ?? {}).map(([name, one]) => ({ ...one, name })),
  rowId: ({ name }) => name,
  rowName: ({ name }) => name,
  empty: "no-renditions",
  columns: {
    n: { value: ({ name }) => name },
    s: {
      value: ({ width, height, fromVideoAtSec: second, fit, format }, { words, locale }) => {
        const pixels = (count: number) => formatNumber(count, { locale });
        const size =
          width && height
            ? `${pixels(width)} × ${pixels(height)}`
            : width
              ? words("width", { width: pixels(width) })
              : height
                ? words("height", { height: pixels(height) })
                : null;
        const from = second === undefined ? null : words("from-second", { second });
        // Said only where it was chosen: absent, the server's default stands.
        const filled = fit && width && height ? words(`fit.${fit}`) : null;
        const encoded = format ? words(`format.${format}`) : null;
        return formatList(
          [size, from, filled, encoded].filter((part) => part !== null),
          { locale },
        );
      },
    },
  },
};

const detail: RecordBinding<Policy> = {
  kind: "record",
  source: thisPolicy,
  title: nameOf,
  // How many files it took, where the server counted them.
  subtitle: ({ key, assetCount }, { words }) =>
    assetCount === undefined
      ? (key ?? "")
      : words("key-and-count", { key: key ?? "", count: assetCount }),
  chips: ({ isSystem, isPrivate }, { words }) => [
    ...(isSystem ? [{ label: words("system"), tone: "neutral" as const }] : []),
    isPrivate
      ? { label: words("private"), tone: "warning" }
      : { label: words("public"), tone: "info" },
  ],
  blocks: {
    "rules.acceptance": {
      kind: "fields",
      rows: {
        kinds: {
          value: ({ allowedKinds }: Policy, reading) =>
            listed(
              allowedKinds?.map((kind) => reading.words(`kind.${kind}`)),
              reading,
            ),
        },
        extensions: {
          value: (policy: Policy, reading) => listed(policy.allowedExtensions, reading),
        },
        "mime-types": {
          value: (policy: Policy, reading) => listed(policy.allowedMimeTypes, reading),
        },
        size: {
          value: ({ minBytes, maxBytes, kindMaxBytes }: Policy, { words, locale }) => ({
            title: words("between", {
              from: formatBytes(minBytes ?? 0, { locale }),
              to: formatBytes(maxBytes, { locale }),
            }),
            subtitle: formatList(
              Object.entries(kindMaxBytes ?? {}).map(([kind, size]) =>
                words("up-to", {
                  kind: words(`kind.${kind}`),
                  size: formatBytes(size, { locale }),
                }),
              ),
              { locale },
            ),
          }),
        },
        files: {
          value: ({ minFiles, maxFiles }: Policy, { words, locale }) =>
            maxFiles === undefined
              ? words("or-more", { from: formatNumber(minFiles ?? 0, { locale }) })
              : words("between", {
                  from: formatNumber(minFiles ?? 0, { locale }),
                  to: formatNumber(maxFiles, { locale }),
                }),
        },
        storage: {
          value: ({ storageTarget }: Policy, { words }) =>
            storageTarget || words("default-storage"),
        },
      },
    },
    "rules.renditions": renditions,
  },
};

/** What the contract counts in is bytes, and what is typed is megabytes. */
const MEGABYTE = 1024 * 1024;
const LARGEST = 10_240;
const bytes = (megabytes: number) => Math.round(megabytes * MEGABYTE);
const megabytes = (count: number | undefined) => (count === undefined ? null : count / MEGABYTE);

const fields: FieldBindings = {
  name: { name: "name", rules: { maxLength: 200 } },
  key: {
    name: "key",
    createOnly: true,
    rules: { maxLength: 61, pattern: "^[a-z][a-z0-9_]{0,60}$" },
  },
  desc: { name: "description" },
  kinds: {
    name: "allowedKinds",
    values: { image: "IMAGE", video: "VIDEO", raw: "RAW", svg: "SVG" },
  },
  ext: { name: "allowedExtensions" },
  mime: { name: "allowedMimeTypes" },
  size: {
    name: "size",
    errors: ["minBytes", "maxBytes"],
    config: () => ({ min: 0, max: LARGEST }),
  },
  kmax: {
    name: "kindMaxBytes",
    config: ({ words }) => ({
      keyLabel: words("kind-column"),
      valueLabel: words("ceiling-column"),
    }),
  },
  files: {
    name: "files",
    errors: ["minFiles", "maxFiles"],
    config: () => ({ min: 0, max: 1000 }),
  },
  priv: { name: "isPrivate" },
  store: { name: "storageTarget" },
  renditions: {
    name: "renditionSet",
    // The server's own rules for a rendition: a name it can store under, sizes
    // in pixels up to 8,000, and a second of the video up to an hour in.
    columns: {
      rendition: {
        name: "name",
        ltr: true,
        required: true,
        unique: true,
        pattern: "^[a-z][a-z0-9_]*$",
      },
      "width-px": { name: "width", kind: "number", min: 1, max: 8000 },
      "height-px": { name: "height", kind: "number", min: 1, max: 8000 },
      "video-second": { name: "fromVideoAtSec", kind: "number", min: 0, max: 3600 },
      // A frame taken from a video is neither resized to a fit nor re-encoded.
      fit: {
        name: "fit",
        kind: "select",
        apartFrom: "fromVideoAtSec",
        options: ({ words }) => FITS.map((one) => ({ value: one, label: words(`fit.${one}`) })),
      },
      format: {
        name: "format",
        kind: "select",
        apartFrom: "fromVideoAtSec",
        options: ({ words }) =>
          FORMATS.map((one) => ({ value: one, label: words(`format.${one}`) })),
      },
    },
    rules: { max: 12 },
  },
};

const SIZES = ["width", "height", "fromVideoAtSec"] as const;
/** How a width and a height are filled; the server's default is the first. */
const FITS = ["cover", "contain"] as const;
/** The encodings a rendition may have; the server's default is the first. */
const FORMATS = ["webp", "avif", "jpeg", "png"] as const;
const CHOICES = ["fit", "format"] as const;

/**
 * The rows as the contract keeps them: by name, with only the sizes that were
 * given, and a fit or a format only where one was chosen. One left empty is not
 * sent, so the server's default stands and an old policy reads as it did.
 */
function renditionSetOf(rows: unknown): Limits["renditionSet"] {
  return Object.fromEntries(
    (Array.isArray(rows) ? (rows as RowValue[]) : [])
      .filter((row) => !isBlankRow(row))
      .map((row) => [
        String(row.name ?? "").trim(),
        Object.fromEntries([
          ...SIZES.flatMap((size) => (typeof row[size] === "number" ? [[size, row[size]]] : [])),
          ...CHOICES.flatMap((choice) =>
            typeof row[choice] === "string" && row[choice] ? [[choice, row[choice]]] : [],
          ),
        ]),
      ]),
  );
}

/** One row a rendition, in the order the server gave them. */
const renditionRows = (set: Policy["renditionSet"]): RowValue[] =>
  Object.entries(set ?? {}).map(([name, sizes]) => ({ name, ...sizes }));

/** What was typed as a ceiling. What does not read as one goes as it is, for the server to refuse. */
function ceilingOf(text: string): number {
  const typed = Number(toLatinDigits(text).trim() || Number.NaN);
  return Number.isFinite(typed) ? bytes(typed) : (text as unknown as number);
}

/**
 * What the form holds, as the contract has it. An emptied "at most" is sent as
 * `null`, which the server refuses beside its field: left out, an edit would
 * keep the old one and say it was saved.
 */
function limits(values: FormValues): Limits {
  const size = toRange(values.size);
  const files = toRange(values.files);
  const open = null as unknown as number;
  return {
    name: String(values.name).trim(),
    description: String(values.description ?? "").trim() || null,
    allowedKinds: values.allowedKinds as Limits["allowedKinds"],
    allowedExtensions: (values.allowedExtensions as string[]).map((one) => one.replace(/^\./, "")),
    allowedMimeTypes: values.allowedMimeTypes as string[],
    minBytes: bytes(size.from ?? 0),
    maxBytes: size.to === null ? open : bytes(size.to),
    kindMaxBytes: Object.fromEntries(
      toPairs(values.kindMaxBytes)
        .filter(({ key }) => key.trim())
        .map(({ key, value }) => [key.trim().toUpperCase(), ceilingOf(value)]),
    ),
    minFiles: files.from ?? 0,
    maxFiles: files.to ?? open,
    isPrivate: values.isPrivate === true,
    storageTarget: String(values.storageTarget ?? "").trim() || null,
    renditionSet: renditionSetOf(values.renditionSet),
  };
}

const form: FormBinding<Policy> = {
  kind: "form",
  fields,
  initial: { size: { from: 0, to: null }, files: { from: 1, to: 1 } },
  request: (values) => ({
    body: {
      key: String(values.key).trim(),
      ...limits(values),
    } satisfies Body<"createUploadPolicy">,
  }),
  after: ({ policy }: Answer<"createUploadPolicy">, tools) =>
    policy?.id ? tools.go("detail", { id: policy.id }) : tools.go("list"),
  edit: {
    source: thisPolicy,
    operation: updateUploadPolicy,
    name: nameOf,
    initial: ({
      minBytes,
      maxBytes,
      kindMaxBytes,
      minFiles,
      maxFiles,
      renditionSet,
      ...policy
    }) => ({
      ...policy,
      size: { from: megabytes(minBytes), to: megabytes(maxBytes) },
      kindMaxBytes: Object.entries(kindMaxBytes ?? {}).map(([key, size]) => ({
        key,
        value: String(size / MEGABYTE),
      })),
      files: { from: minFiles ?? null, to: maxFiles ?? null },
      renditionSet: renditionRows(renditionSet),
    }),
    request: (values) => ({ body: limits(values) satisfies Body<"updateUploadPolicy"> }),
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

export const binding: PageBinding = {
  recordName: nameOf,
  views: { list, detail, form },
  actions: {
    delete: { when: ({ isSystem }: Policy) => !isSystem },
    "rebuild-renditions": {
      when: ({ renditionSet }: Policy) => Object.keys(renditionSet ?? {}).length > 0,
    },
  },
  dialogs: {
    simulate: { kind: "custom", Component: SimulateDialog },
    regenerate: {
      kind: "confirm",
      values: ({ assetCount }: Policy) => ({ count: String(assetCount ?? 0) }),
      request: ({ id }: Policy) => ({ params: { id: id! } }),
    },
    delete: {
      kind: "confirm",
      request: ({ id }: Policy) => ({ params: { id: id! } }),
      after: (_answer, tools, { id }: Policy, page) => {
        if (page.id === id) tools.go("list");
      },
    },
  },
};
