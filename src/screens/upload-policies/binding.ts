import {
  getStorageStatus,
  getUploadPolicy,
  listUploadPolicies,
  updateUploadPolicy,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatBytes, formatList, formatNumber } from "@/lib/format";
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

import type { Policy, PolicyDetail } from "./policies";
import { PolicyFigures } from "./PolicyFigures";
import { PolicyHistory } from "./PolicyHistory";
import { forgetSizes, rememberSizes } from "./resized";
import { SimulateDialog } from "./SimulateDialog";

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
  filters: { created: { key: "created", range: true } },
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
    used: { value: (policy) => policy.assetCount, optional: true },
  },
};

/** A frame of a video is not encoded again, and PNG keeps every pixel: neither has a quality. */
const withoutQuality = ({ format, fromVideoAtSec }: Readonly<Record<string, unknown>>) =>
  format === "png" || typeof fromVideoAtSec === "number";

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
      value: ({ width, height, fromVideoAtSec: second }, { words, locale }) => {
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
        return formatList(
          [size, from].filter((part) => part !== null),
          { locale },
        );
      },
    },
    // Left out, the server's own default stands, and the contract names it. A frame
    // of a video has neither, and one side alone leaves nothing to fill.
    fit: {
      value: ({ width, height, fromVideoAtSec, fit = "cover" }, { words }) =>
        width && height && fromVideoAtSec === undefined ? words(`fit.${fit}`) : null,
    },
    f: {
      value: ({ fromVideoAtSec, format = "webp" }, { words }) =>
        fromVideoAtSec === undefined ? words(`format.${format}`) : null,
    },
    q: {
      value: ({ quality, ...one }, { locale, words }) =>
        withoutQuality(one)
          ? null
          : quality === undefined
            ? words("quality-default")
            : formatNumber(quality, { locale }),
    },
  },
};

const detail: RecordBinding<Policy> = {
  kind: "record",
  source: thisPolicy,
  title: nameOf,
  subtitle: ({ key }) => key ?? "",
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
    "rules.stats": { kind: "custom", Component: PolicyFigures },
    "history.timeline": { kind: "custom", Component: PolicyHistory },
  },
};

/** What the contract counts in is bytes, and what is typed is megabytes. */
const MEGABYTE = 1024 * 1024;
const LARGEST = 10_240;
const bytes = (megabytes: number) => Math.round(megabytes * MEGABYTE);
const megabytes = (count: number | undefined) => (count === undefined ? null : count / MEGABYTE);

/** The ceiling of one kind has a field of its own. */
const KINDS = (["IMAGE", "VIDEO", "RAW", "SVG"] as const).map((kind) => ({
  kind,
  id: `max-${kind.toLowerCase()}`,
  field: `max${kind}`,
}));

/** No location can be called this, so it is the field's word for none named. */
const DEFAULT_STORE = "@default";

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
  ...Object.fromEntries(
    KINDS.map(({ id, field }, index) => [
      id,
      {
        name: field,
        // The server complains of the four together: said once, at the first.
        ...(index === 0 && { errors: ["kindMaxBytes"] }),
        config: () => ({ min: 0, max: LARGEST }),
      },
    ]),
  ),
  files: {
    name: "files",
    errors: ["minFiles", "maxFiles"],
    config: () => ({ min: 0, max: 1000 }),
  },
  priv: { name: "isPrivate" },
  location: {
    name: "storageTarget",
    values: { default: DEFAULT_STORE },
    keepsOwn: true,
    choices: {
      operation: getStorageStatus,
      pick: ({ locations }: Answer<"getStorageStatus">) =>
        locations.filter(({ configured }) => configured),
      choice: (
        { name, isPublic }: Answer<"getStorageStatus">["locations"][number],
        _page,
        _about,
        { words },
      ) => ({ value: name, label: isPublic ? words("public-location", { name }) : name }),
    },
  },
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
      quality: { name: "quality", kind: "number", min: 1, max: 100, absentOn: withoutQuality },
    },
    rules: { max: 12 },
  },
};

/** How a width and a height are filled; the server's default is the first. */
const FITS = ["cover", "contain"] as const;
/** The encodings a rendition may have; the server's default is the first. */
const FORMATS = ["webp", "avif", "jpeg", "png"] as const;

/**
 * The rows as the contract keeps them, by name. The server replaces the set whole,
 * so a row goes back with everything it came with, a property this form does not
 * draw too. A cell left empty is not sent, so the server's default stands.
 */
function renditionSetOf(rows: unknown): Limits["renditionSet"] {
  return Object.fromEntries(
    (Array.isArray(rows) ? (rows as RowValue[]) : [])
      .filter((row) => !isBlankRow(row))
      .map(({ name, ...row }) => [
        String(name ?? "").trim(),
        Object.fromEntries(
          Object.entries(row).filter(
            ([key, value]) =>
              value !== null &&
              value !== undefined &&
              value !== "" &&
              !(key === "quality" && withoutQuality(row)),
          ),
        ),
      ]),
  );
}

/** One row a rendition, in the order the server gave them. */
const renditionRows = (set: Policy["renditionSet"]): RowValue[] =>
  Object.entries(set ?? {}).map(([name, sizes]) => ({ name, ...sizes }));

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
      KINDS.flatMap(({ kind, field }) => {
        const typed = values[field];
        return typeof typed === "number" ? [[kind, bytes(typed)]] : [];
      }),
    ),
    minFiles: files.from ?? 0,
    maxFiles: files.to ?? open,
    isPrivate: values.isPrivate === true,
    storageTarget:
      values.storageTarget && values.storageTarget !== DEFAULT_STORE
        ? String(values.storageTarget)
        : null,
    renditionSet: renditionSetOf(values.renditionSet),
  };
}

const form: FormBinding<Policy> = {
  kind: "form",
  fields,
  initial: {
    size: { from: 0, to: null },
    files: { from: 1, to: 1 },
    storageTarget: DEFAULT_STORE,
  },
  request: (values) => ({
    body: {
      key: String(values.key).trim(),
      ...limits(values),
    } satisfies Body<"createUploadPolicy">,
  }),
  after: ({ policy }: Answer<"createUploadPolicy">, tools) =>
    policy?.id ? tools.go("detail", { id: policy.id }) : tools.go("list"),
};

/** The same fields on a policy that is there: its key is shown and not sent. */
const edit: FormBinding<Policy> = {
  kind: "form",
  fields,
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
      storageTarget,
      ...policy
    }) => ({
      ...policy,
      size: { from: megabytes(minBytes), to: megabytes(maxBytes) },
      ...Object.fromEntries(
        KINDS.map(({ kind, field }) => [field, megabytes(kindMaxBytes?.[kind])]),
      ),
      storageTarget: storageTarget ?? DEFAULT_STORE,
      files: { from: minFiles ?? null, to: maxFiles ?? null },
      renditionSet: renditionRows(renditionSet),
    }),
    request: (values, _page, policy) => {
      const body = limits(values) satisfies Body<"updateUploadPolicy">;
      rememberSizes(policy, body.renditionSet);
      return { body };
    },
  },
};

export const binding: PageBinding = {
  recordName: nameOf,
  views: { list, detail, form, edit },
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
      values: ({ assetCount, regeneration }: PolicyDetail) => ({
        count: String(assetCount ?? 0),
        running: regeneration?.status === "running" ? "yes" : "no",
      }),
      request: ({ id }: Policy) => ({ params: { id: id! } }),
      after: (_answer, _tools, { id }: Policy) => forgetSizes(id!),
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
