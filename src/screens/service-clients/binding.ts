import { getServiceClient, listServiceClients } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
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

import { Access } from "./Access";
import { RATE } from "./client-fields";
import { ClientHistory } from "./ClientHistory";
import { endsSoon, listed, LIVE_LIMIT, rate, type Client, type Detail, type Key } from "./clients";
import { EditClientDialog } from "./EditClientDialog";
import { IssuedKeyDialog } from "./IssuedKeyDialog";
import { scopeChoices, scopeNames } from "./scopes";

type Changes = Body<"updateServiceClient">;
type Created = Body<"createServiceClient">;

const active = (client: Pick<Client, "status">) => client.status === "ACTIVE";

const state = (client: Pick<Client, "status">, { words }: Reading): Chip =>
  active(client)
    ? { label: words("active"), tone: "success" }
    : { label: words("disabled"), tone: "neutral" };

const list: ListBinding<Client> = {
  kind: "list",
  operation: listServiceClients,
  rowId: (client) => client.id,
  rowName: (client) => client.name,
  rowParams: ({ id }) => ({ id }),
  // The subtitle says so too: the chip is not read out.
  chips: ({ words }) => [{ label: words("experimental"), tone: "warning" }],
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
      names: scopeNames,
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
        endsSoon(key)
          ? { label: words("state-ending"), tone: "warning" }
          : key.state === "LIVE"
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
  chips: (client, reading) => {
    const count = client.keys.filter((key) => key.state === "LIVE").length;
    if (count === 0) return [state(client, reading)];
    const full = count >= LIVE_LIMIT;
    return [
      state(client, reading),
      {
        label: reading.words(full ? "live-keys-limit" : "live-keys", { count }),
        tone: full ? "warning" : "info",
      },
    ];
  },
  blocks: {
    "keys.every-key-it-has-had": keys,
    "keys.access": { kind: "custom", Component: Access },
    "history.timeline": { kind: "custom", Component: ClientHistory },
  },
};

const fields: FieldBindings = {
  name: { name: "name", rules: { maxLength: 120 } },
  key: { name: "key", rules: { pattern: "^[a-z0-9][a-z0-9_-]{1,62}$", maxLength: 63 } },
  desc: { name: "description", rules: { maxLength: 500 } },
  scopes: { name: "scopes", choices: scopeChoices() },
  ips: { name: "allowedIps" },
  rate: RATE,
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
    edit: { kind: "custom", Component: EditClientDialog },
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
