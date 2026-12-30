import { getServiceClient, listServiceClients } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  FieldBindings,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { IssuedKeyDialog } from "./IssuedKeyDialog";

type Client = Row<"listServiceClients", "serviceClients">;
type Detail = NonNullable<Answer<"getServiceClient">["serviceClient"]>;
type Key = Detail["keys"][number];
type Changes = Body<"updateServiceClient">;
type Created = Body<"createServiceClient">;

const active = (client: Pick<Client, "status">) => client.status === "ACTIVE";

const state = (client: Pick<Client, "status">, { words }: Reading): Chip =>
  active(client)
    ? { label: words("active"), tone: "success" }
    : { label: words("disabled"), tone: "neutral" };

/** What a list of words holds, each once: the server refuses a repeated one. */
const listed = (value: unknown): string[] => [
  ...new Set(Array.isArray(value) ? value.map((one) => String(one).trim()).filter(Boolean) : []),
];

/** An empty box is "no limit", which the contract says as `null`. */
const rate = (value: unknown): number | null => (typeof value === "number" ? value : null);

const list: ListBinding<Client> = {
  kind: "list",
  operation: listServiceClients,
  rowId: (client) => client.id,
  rowName: (client) => client.name,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  figures: [
    {
      name: "withLiveKeys",
      words: "figure-with-live-keys",
      filter: { key: "keys", value: "live" },
      tone: "success",
    },
    {
      name: "withoutLiveKeys",
      words: "figure-without-live-keys",
      filter: { key: "keys", value: "none" },
      tone: "neutral",
    },
  ],
  columns: {
    name: {
      value: (client) => ({ title: client.name, subtitle: client.description }),
      sort: "name",
    },
    key: { value: (client) => client.key, sort: "key" },
    scopes: {
      value: (client) => client.scopes.map((scope) => ({ label: scope, tone: "neutral" as const })),
    },
    keys: { value: (client) => client.liveKeys },
    rate: { value: (client) => client.ratePerMinute },
    s: { value: state },
  },
  filters: { created: { key: "created", range: true } },
};

const keys: TableBlockBinding<Key> = {
  kind: "table",
  operation: getServiceClient,
  pick: (answer: Answer<"getServiceClient">) => answer.serviceClient.keys,
  rowId: (key) => key.id,
  rowName: (key) => key.prefix,
  empty: "no-keys",
  columns: {
    p: { value: (key) => key.prefix },
    l: { value: (key) => key.label },
    s: {
      value: (key, { words }): Chip =>
        key.state === "LIVE"
          ? { label: words("state-live"), tone: "success" }
          : key.state === "EXPIRED"
            ? { label: words("state-expired"), tone: "neutral" }
            : { label: words("state-revoked"), tone: "danger" },
    },
    u: { value: (key) => key.lastUsedAt },
    e: { value: (key) => key.expiresAt },
  },
};

const detail: RecordBinding<Detail> = {
  kind: "record",
  source: {
    operation: getServiceClient,
    pick: (answer: Answer<"getServiceClient">) => answer.serviceClient,
  },
  title: (client) => client.name,
  subtitle: (client) => client.key,
  chips: (client, reading) => [
    state(client, reading),
    ...(client.keys.some((key) => key.state === "LIVE")
      ? [
          {
            label: reading.words("live-keys", {
              count: client.keys.filter((key) => key.state === "LIVE").length,
            }),
            tone: "info" as const,
          },
        ]
      : []),
  ],
  blocks: {
    "keys.every-key-it-has-had": keys,
    "keys.access": {
      kind: "fields",
      rows: {
        scopes: { value: (client: Detail) => client.scopes.join(", ") },
        "allowed-addresses": { value: (client: Detail) => client.allowedIps.join(", ") },
        "rate-per-minute": { value: (client: Detail) => client.ratePerMinute },
        description: { value: (client: Detail) => client.description },
      },
    },
  },
};

const fields: FieldBindings = {
  name: { name: "name", rules: { maxLength: 120 } },
  key: { name: "key", rules: { pattern: "^[a-z0-9][a-z0-9_-]{1,62}$", maxLength: 63 } },
  desc: { name: "description", rules: { maxLength: 500 } },
  scopes: { name: "scopes" },
  ips: { name: "allowedIps" },
  rate: { name: "ratePerMinute", rules: { min: 1, max: 60000 } },
};

const form: FormBinding<Client> = {
  kind: "form",
  fields,
  request: (values: FormValues) => ({
    body: {
      key: String(values.key).trim(),
      name: String(values.name).trim(),
      ...(values.description ? { description: String(values.description) } : {}),
      scopes: listed(values.scopes),
      allowedIps: listed(values.allowedIps),
      ratePerMinute: rate(values.ratePerMinute),
    } satisfies Created,
  }),
  after: (created: Answer<"createServiceClient">, tools) =>
    tools.go("detail", { id: created.serviceClient.id }),
};

const issue: FormDialogBinding<Client> = {
  kind: "form",
  fields: {
    label: { name: "label", rules: { maxLength: 120 } },
    exp: { name: "expiresAt" },
  },
  request: ({ label, expiresAt }, _page, client) => ({
    params: { id: client.id },
    body: {
      ...(label ? { label: String(label).trim() } : {}),
      ...(expiresAt ? { expiresAt: String(expiresAt) } : {}),
    } satisfies Body<"issueServiceClientKey">,
  }),
  // The whole key is in this answer and nowhere else; the dialog it opens is
  // the only place it is ever drawn.
  after: (answer: Answer<"issueServiceClientKey">, tools) => tools.open("key", answer.key),
};

const edit: FormDialogBinding<Client> = {
  kind: "form",
  fields: {
    name: { name: "name", rules: { maxLength: 120 } },
    scopes: { name: "scopes" },
    ips: { name: "allowedIps" },
    rate: { name: "ratePerMinute", rules: { min: 1, max: 60000 } },
    status: { name: "status", values: { active: "ACTIVE", disabled: "DISABLED" } },
  },
  initial: (client: Client) => ({
    name: client.name,
    scopes: client.scopes,
    allowedIps: client.allowedIps,
    ratePerMinute: client.ratePerMinute,
    status: client.status,
  }),
  request: (values, _page, client) => ({
    params: { id: client.id },
    body: {
      name: String(values.name).trim(),
      scopes: listed(values.scopes),
      allowedIps: listed(values.allowedIps),
      ratePerMinute: rate(values.ratePerMinute),
      ...(values.status ? { status: values.status as Changes["status"] } : {}),
    } satisfies Changes,
  }),
};

export const binding: PageBinding = {
  recordName: (client: Client) => client.name,
  views: { list, detail, form },
  actions: {
    "issue-a-key": { when: active },
    disable: { when: active },
    "disable-the-client": { when: active },
    // A key that is expired or already revoked has nothing left to revoke.
    revoke: { when: (key: Key) => key.state === "LIVE" },
  },
  dialogs: {
    issue,
    key: { kind: "custom", Component: IssuedKeyDialog },
    edit,
    revoke: {
      kind: "confirm",
      request: ({ id }: Key) => ({ params: { keyId: id } }),
    },
    disable: {
      kind: "confirm",
      request: ({ id }: Client) => ({
        params: { id },
        body: { status: "DISABLED" } satisfies Changes,
      }),
    },
  },
};
