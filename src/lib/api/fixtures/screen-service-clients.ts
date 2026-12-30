import {
  createServiceClient,
  getServiceClient,
  issueServiceClientKey,
  listServiceClients,
  revokeServiceClientKey,
  updateServiceClient,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Client = NonNullable<Answer<"getServiceClient">["serviceClient"]>;
type Key = Client["keys"][number];

const SCOPES = [
  { key: "catalog:read", label: "Read the catalogue", description: "Products and prices" },
  { key: "inventory:write", label: "Update stock", description: "Stock levels" },
  { key: "orders:read", label: "Read orders", description: "Every organisation's orders" },
];

/** At most this many keys are live at once, as the design says of the instance. */
const LIVE_LIMIT = 2;

const key = (id: number, state: Key["state"], label: string | null): Key => ({
  id: `sck_${id}`,
  prefix: `qsk_f${id}0${id}`,
  label,
  state,
  expiresAt: state === "EXPIRED" ? "2026-09-23T00:00:00.000Z" : null,
  revokedAt: state === "REVOKED" ? "2026-07-01T00:00:00.000Z" : null,
  lastUsedAt: state === "LIVE" ? "2026-12-19T09:30:00.000Z" : null,
  createdAt: "2026-06-01T08:00:00.000Z",
});

/** Invented clients, none of them real. */
const seedClients = (): Client[] => [
  {
    id: "sc_1",
    key: "partner-warehouse",
    name: "Partner warehouse",
    description: "Stock updates",
    status: "ACTIVE",
    // The module of the second is off, so the server offers it to nobody.
    scopes: ["inventory:write", "loyalty:read"],
    allowedIps: ["203.0.113.0/24"],
    ratePerMinute: 600,
    createdAt: "2026-10-04T08:00:00.000Z",
    updatedAt: "2026-10-04T08:00:00.000Z",
    keys: [key(1, "LIVE", "Main server"), key(2, "LIVE", "Old server"), key(3, "REVOKED", null)],
  },
  {
    id: "sc_2",
    key: "accounting",
    name: "Accounting",
    description: "Reads orders",
    status: "ACTIVE",
    scopes: ["orders:read"],
    allowedIps: [],
    ratePerMinute: null,
    createdAt: "2026-10-05T08:00:00.000Z",
    updatedAt: "2026-10-05T08:00:00.000Z",
    keys: [{ ...key(4, "LIVE", "Ledger"), expiresAt: "2027-01-05T00:00:00.000Z" }],
  },
  {
    id: "sc_3",
    key: "legacy-app",
    name: "Old app",
    description: null,
    status: "DISABLED",
    scopes: ["catalog:read"],
    allowedIps: [],
    ratePerMinute: 120,
    createdAt: "2026-10-06T08:00:00.000Z",
    updatedAt: "2026-10-06T08:00:00.000Z",
    keys: [key(5, "EXPIRED", "Testing")],
  },
];

const live = (client: Client) => client.keys.filter((one) => one.state === "LIVE").length;

/** What the list says of a client: all of it but the keys, and how many are live. */
const row = (client: Client) => {
  const { keys, ...rest } = client;
  return { ...rest, liveKeys: keys.filter((one) => one.state === "LIVE").length };
};

export function serviceClientAnswers(): FixtureAnswer[] {
  let clients = seedClients();
  let issued = 100;

  const missing = () =>
    refuse(404, "NOT_FOUND", "service_clients.not_found", "There is no such client.");
  const find = (id: string | undefined) => clients.find((one) => one.id === id);
  const keep = (next: Client): Client => {
    clients = clients.map((one) => (one.id === next.id ? next : one));
    return next;
  };

  return [
    [
      listServiceClients,
      (request) => {
        const page = paged("serviceClients", clients.map(row), request);
        return ok({ ...(page.body as object), availableScopes: SCOPES });
      },
    ],
    [
      getServiceClient,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ serviceClient: found }) : missing();
      },
    ],
    [
      createServiceClient,
      ({ body }) => {
        if (clients.some((one) => one.key === body.key)) {
          return refuse(
            409,
            "CONFLICT",
            "service_clients.key_taken",
            "Another client has this slug.",
          );
        }
        const created: Client = {
          id: `sc_${clients.length + 1}`,
          description: null,
          status: "ACTIVE",
          scopes: [],
          allowedIps: [],
          ratePerMinute: null,
          createdAt: "2026-12-20T08:00:00.000Z",
          updatedAt: "2026-12-20T08:00:00.000Z",
          ...(body as Pick<Client, "key" | "name"> & Partial<Client>),
          keys: [],
        };
        clients = [...clients, created];
        return ok({ serviceClient: created }, 201);
      },
    ],
    [
      updateServiceClient,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        return ok({ serviceClient: keep({ ...found, ...(body as Partial<Client>) }) });
      },
    ],
    [
      issueServiceClientKey,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (live(found) >= LIVE_LIMIT) {
          return refuse(409, "CONFLICT", "service_clients.key_limit", "Two keys are live already.");
        }
        issued += 1;
        const fresh: Key = {
          ...key(issued, "LIVE", (body.label as string | null | undefined) ?? null),
          expiresAt: (body.expiresAt as string | null | undefined) ?? null,
        };
        keep({ ...found, keys: [...found.keys, fresh] });
        // The whole key is in this one answer. It is a made-up string, not a secret.
        return ok(
          { key: `${fresh.prefix}_example-key-not-a-secret`, serviceClientKey: fresh },
          201,
        );
      },
    ],
    [
      revokeServiceClientKey,
      ({ params }) => {
        const found = find(params.id);
        const target = found?.keys.find((one) => one.id === params.keyId);
        if (!found || !target) return missing();
        const revoked: Key = { ...target, state: "REVOKED", revokedAt: "2026-12-20T08:00:00.000Z" };
        keep({ ...found, keys: found.keys.map((one) => (one.id === revoked.id ? revoked : one)) });
        return ok({ serviceClientKey: revoked });
      },
    ],
  ];
}
