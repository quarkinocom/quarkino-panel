import {
  getExportDestination,
  listExportDestinations,
  listExportSchedules,
  updateExportDestination,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatNumber } from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";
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

import { DeleteDestinationDialog } from "./DeleteDestinationDialog";
import { DestinationHistory, SchedulesHere } from "./destination-blocks";

type Listed = Row<"listExportDestinations", "destinations">;
type Destination = NonNullable<Answer<"getExportDestination">["destination"]>;
type Created = Body<"createExportDestination">;
type Changes = Body<"updateExportDestination">;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Storage kinds the contract names, each a chip. */
const kind = (destination: Pick<Destination, "kind">): Chip | null =>
  destination.kind ? { label: destination.kind, tone: "info" } : null;

const thisDestination = {
  operation: getExportDestination,
  pick: (answer: Answer<"getExportDestination">) => answer.destination,
};

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listExportDestinations,
  // The server answers every destination at once.
  pick: (answer: Answer<"listExportDestinations">) => answer.destinations ?? [],
  rowId: (destination) => destination.id!,
  rowName: (destination) => destination.label ?? "",
  rowParams: ({ id }) => ({ id: id! }),
  counts: [{ words: "count-total" }],
  searchText: (destination) =>
    [destination.label, destination.bucket, destination.endpoint].join(" "),
  columns: {
    label: {
      value: (destination) => ({ title: destination.label ?? "", subtitle: destination.endpoint }),
    },
    kind: { value: kind },
    bucket: { value: (destination) => destination.bucket },
    // Counted from the schedules this person may see, which the server answers whole.
    used: {
      value: (destination) => destination.id,
      names: {
        operation: listExportSchedules,
        pick: ({ schedules = [] }: Answer<"listExportSchedules">) => {
          const held = new Map<string, number>();
          for (const { destination } of schedules) {
            if (destination?.id) held.set(destination.id, (held.get(destination.id) ?? 0) + 1);
          }
          return [...held];
        },
        choice: (
          [id, held]: [string, number],
          _page: PageParams,
          _about: never,
          { locale }: Reading,
        ) => ({
          value: id,
          label: formatNumber(held, { locale }),
        }),
      },
    },
    fp: { value: (destination) => destination.credentialsFingerprint },
    upd: { value: (destination) => destination.updatedAt },
  },
};

const detail: RecordBinding<Destination> = {
  kind: "record",
  source: thisDestination,
  title: (destination) => destination.label ?? "",
  subtitle: (destination) =>
    [destination.kind, destination.endpoint, destination.bucket].filter(Boolean).join(" · "),
  blocks: {
    "overview.address": {
      kind: "fields",
      rows: {
        label: { value: (destination: Destination) => destination.label },
        kind: { value: kind },
        endpoint: { value: (destination: Destination) => destination.endpoint },
        bucket: { value: (destination: Destination) => destination.bucket },
        region: { value: (destination: Destination) => destination.region },
        "path-prefix": { value: (destination: Destination) => destination.pathPrefix },
      },
    },
    "overview.key": {
      kind: "fields",
      rows: {
        "key-fingerprint": {
          value: (destination: Destination) => destination.credentialsFingerprint,
        },
        // The secret is sealed on arrival and never comes back.
        "secret-key": { value: (_destination: Destination, { words }) => words("sealed") },
        created: { value: (destination: Destination) => destination.createdAt },
        updated: { value: (destination: Destination) => destination.updatedAt },
      },
    },
    "overview.scheduled-exports-you-can-see": { kind: "custom", Component: SchedulesHere },
    "overview.callout": { kind: "callout" },
    "history.changes": { kind: "custom", Component: DestinationHistory },
  },
};

const address: FieldBindings = {
  label: { name: "label", rules: { maxLength: 120 } },
  endpoint: { name: "endpoint", rules: { minLength: 8, maxLength: 512 }, autocomplete: "off" },
  bucket: { name: "bucket", rules: { maxLength: 255 } },
  pathPrefix: { name: "pathPrefix", rules: { maxLength: 255 } },
};

const key: FieldBindings = {
  accessKeyId: { name: "accessKeyId", rules: { maxLength: 256 }, autocomplete: "off" },
  secretAccessKey: {
    name: "secretAccessKey",
    rules: { maxLength: 512 },
    autocomplete: "new-password",
  },
};

const create: FormBinding<Destination> = {
  kind: "form",
  fields: { ...address, region: { name: "region", rules: { maxLength: 64 } }, ...key },
  request: (values: FormValues) => ({
    body: {
      label: text(values.label),
      endpoint: text(values.endpoint),
      bucket: text(values.bucket),
      accessKeyId: text(values.accessKeyId),
      // A secret is sent as it was typed.
      secretAccessKey: typeof values.secretAccessKey === "string" ? values.secretAccessKey : "",
      ...(text(values.region) ? { region: text(values.region) } : {}),
      ...(text(values.pathPrefix) ? { pathPrefix: text(values.pathPrefix) } : {}),
    } satisfies Created,
  }),
  after: (created: Answer<"createExportDestination">, tools) =>
    tools.go("detail", { id: created.destination!.id! }),
};

const edit: FormBinding<Destination> = {
  kind: "form",
  fields: { ...address, fp: { name: "credentialsFingerprint" }, ...key },
  request: () => {
    throw new Error("The edit page never creates.");
  },
  edit: {
    source: thisDestination,
    operation: updateExportDestination,
    name: (destination) => destination.label ?? "",
    initial: (destination) => ({
      label: destination.label,
      endpoint: destination.endpoint,
      bucket: destination.bucket,
      pathPrefix: destination.pathPrefix ?? "",
      credentialsFingerprint: destination.credentialsFingerprint,
    }),
    request: (values, params, destination) => {
      const changed = (name: keyof Destination & keyof Changes, now: unknown) =>
        text(now) !== (destination[name] ?? "") ? { [name]: text(now) } : {};
      // The key moves as a pair or not at all: a half is sent as it is, and refused.
      const secret = typeof values.secretAccessKey === "string" ? values.secretAccessKey : "";
      return {
        params: { id: params.id ?? destination.id! },
        body: {
          ...changed("label", values.label),
          ...changed("endpoint", values.endpoint),
          ...changed("bucket", values.bucket),
          ...changed("pathPrefix", values.pathPrefix),
          ...(text(values.accessKeyId) ? { accessKeyId: text(values.accessKeyId) } : {}),
          ...(secret ? { secretAccessKey: secret } : {}),
        } satisfies Changes,
      };
    },
  },
};

export const binding: PageBinding = {
  recordName: (destination: Destination) => destination.label ?? "",
  views: { list, detail, form: create, edit },
  dialogs: {
    delete: { kind: "custom", Component: DeleteDestinationDialog },
    deleteInUse: { kind: "custom", Component: DeleteDestinationDialog },
    moveSchedule: { kind: "custom", Component: DeleteDestinationDialog },
    deleteSchedule: { kind: "custom", Component: DeleteDestinationDialog },
  },
};
