import {
  applyLabelToRecord,
  confirmTimelineNode,
  createAutomationProvider,
  createLabel,
  createRemark,
  deleteAutomationProvider,
  deleteLabel,
  deleteRemark,
  getRecordHistory,
  getRemarkThread,
  getSuggestionQuality,
  getTimeline,
  listAssistActions,
  listAutomationProviders,
  listLabelOperators,
  listLabels,
  listLabelsOnRecord,
  listRemarks,
  recordTimelineNode,
  removeLabelFromRecord,
  restoreHistoryValue,
  searchChangeHistory,
  setLabelOperators,
  updateAutomationProvider,
  updateLabel,
  updateRemark,
  verifyAutomationProvider,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";
import { orderRemarks } from "./screen-orders.ts";

type Label = Row<"listLabels", "labels">;
type OnRecord = Answer<"listLabelsOnRecord">["labels"][number];
type Remark = Row<"listRemarks", "remarks">;
type Node = Row<"getTimeline", "nodes">;
type Change = Row<"getRecordHistory", "changes">;
type Hit = Answer<"searchChangeHistory">["hits"][number];
type Vendor = Row<"listAutomationProviders", "providers">;
type Actor = NonNullable<Remark["author"]>;

const NOW = "2026-12-21T09:58:00.000Z";
const OPERATOR: Actor = {
  id: "usr_fixture",
  displayName: "Fixture Operator",
  avatarUrl: null,
  deleted: false,
};
const AMIR: Actor = { ...OPERATOR, id: "usr_amir", displayName: "Amir Kazemi" };

type Adapter = Answer<"listAutomationProviders">["adapters"][number];
type Setting = NonNullable<Adapter["settingFields"]>[number];

const setting = (name: string, words: string, more: Partial<Setting> = {}): Setting => ({
  name,
  label: words,
  labelKey: `automation.field.${name}`,
  hint: null,
  hintKey: null,
  type: "string",
  kind: "text",
  required: false,
  ...more,
});
const NUMBERS = [
  setting("timeoutMs", "Timeout (ms)", {
    type: "number",
    kind: "number",
    min: 1_000,
    max: 300_000,
    default: 60_000,
  }),
  setting("pricePerMillionMinor", "Price per million units", {
    type: "number",
    kind: "number",
    min: 0,
    hint: "In minor units.",
  }),
];

/** What a vendor may be connected with, the same two for each purpose. */
const ADAPTERS: Adapter[] = (["translation", "assist", "vision"] as const).flatMap((purpose) => {
  const adapter = (providerKey: string, words: string, settingFields: Setting[]): Adapter => ({
    providerKey,
    purpose,
    label: words,
    labelKey: `automation.adapter.${providerKey}`,
    metered: true,
    credentialFields: [
      { name: "apiKey", label: "API key", labelKey: "automation.credential.apiKey" },
    ],
    settingFields,
  });
  return [
    adapter("openai_compatible", "OpenAI-compatible service (OpenAI, OpenRouter and others)", [
      setting("baseUrl", "Service address", {
        required: true,
        pattern: "^\\s*https?:\\/\\/[^\\s?#@]+\\s*$",
        hint: "The address up to /v1, such as https://openrouter.ai/api/v1.",
      }),
      setting("model", "Model", { required: true, hint: "As the service names it." }),
      ...NUMBERS,
    ]),
    adapter("http_json", "The core's own JSON over HTTP", [
      setting("endpoint", "JSON endpoint", { required: true }),
      setting("model", "Model"),
      ...NUMBERS,
    ]),
  ];
});

const label = (id: string, key: string, name: string, more: Partial<Label> = {}): Label => ({
  id,
  key,
  name,
  colour: null,
  description: null,
  applicableOwnerTypes: [],
  canApply: true,
  translations: {},
  parentId: null,
  sortOrder: 0,
  createdAt: "2026-11-02T08:00:00.000Z",
  updatedAt: "2026-11-02T08:00:00.000Z",
  ...more,
});

const remark = (
  id: string,
  author: Actor,
  body: string,
  createdAt: string,
  more: Partial<Remark> = {},
): Remark => ({
  id,
  targetType: "order",
  targetId: "ord_1",
  authorId: author.id,
  author,
  body,
  isPinned: false,
  parentId: null,
  threadRootId: null,
  createdAt,
  updatedAt: createdAt,
  ...more,
});

const node = (id: string, words: string, occurredAt: string, more: Partial<Node> = {}): Node => ({
  id,
  source: "node",
  kind: "note",
  type: "recorded",
  label: words,
  occurredAt,
  confirmable: false,
  confirmedAt: null,
  ...more,
});

const SETTING: Change = {
  id: "chr_2",
  batchId: "chb_2",
  operation: "UPDATE",
  occurredAt: "2026-12-20T09:00:00.000Z",
  actorId: AMIR.id,
  actorKind: "ADMIN",
  actor: AMIR,
  changes: [
    {
      field: "value",
      label: "Value",
      oldValue: "30",
      newValue: "45",
      truncated: false,
      valuesRecorded: true,
    },
  ],
};

const HITS: Hit[] = [
  {
    changeRecordId: "chr_2",
    targetType: "setting",
    targetId: "cart_hold_minutes",
    field: "value",
    label: "Value",
    oldValue: "30",
    newValue: "45",
    truncated: false,
    valuesRecorded: true,
    occurredAt: SETTING.occurredAt,
    actorId: AMIR.id,
    actorKind: "ADMIN",
    actor: AMIR,
  },
];

const vendor = (id: string, more: Partial<Vendor>): Vendor => ({
  id,
  key: id,
  name: id,
  providerKey: "http_json",
  purpose: "translation",
  enabled: false,
  position: 0,
  settings: { endpoint: "https://models.example.com/v1" },
  credentialFields: [],
  requiredCredentialFields: ["apiKey"],
  createdAt: "2026-11-02T08:00:00.000Z",
  updatedAt: "2026-11-02T08:00:00.000Z",
  ...more,
});

const missing = (key: string) => refuse(404, "NOT_FOUND", key, "Not found.");

/** Every kind of record that can carry a label. */
const OWNER_TYPES = ["orders", "users", "entries", "cases", "submissions"];

export function platformAnswers(): FixtureAnswer[] {
  let labels: Label[] = [
    label("lbl_1", "phone_follow_up", "Phone follow-up", {
      description: "Call before it is sent",
      applicableOwnerTypes: ["orders", "users"],
    }),
    label("lbl_2", "vip", "VIP", { translations: { fa: "مشتری ویژه" } }),
    label("lbl_3", "fraud_review", "Fraud review", {
      applicableOwnerTypes: ["orders"],
      canApply: false,
    }),
  ];
  /** The labels on each record, by `ownerType/ownerId`, with when each was put on. */
  const carried = new Map<string, { key: string; assignedAt: string }[]>([
    ["entries/ent_1", [{ key: "phone_follow_up", assignedAt: "2026-06-20T07:58:00.000Z" }]],
    [
      "orders/ord_1",
      [
        { key: "phone_follow_up", assignedAt: "2026-12-21T07:58:00.000Z" },
        { key: "fraud_review", assignedAt: "2026-12-20T07:58:00.000Z" },
      ],
    ],
  ]);
  const onRecord = (owner: string): OnRecord[] =>
    (carried.get(owner) ?? []).flatMap(({ key, assignedAt }) => {
      const found = labels.find((one) => one.key === key);
      return found
        ? [
            {
              key,
              name: found.name,
              displayName: found.name,
              colour: found.colour ?? null,
              canApply: found.canApply ?? true,
              assignedAt,
            },
          ]
        : [];
    });
  const operators = new Map<string, string[]>([["lbl_1", ["usr_amir"]]]);
  let remarks: Remark[] = [
    remark(
      "rmk_1",
      OPERATOR,
      "The customer called and will pay tomorrow.",
      "2026-12-21T09:30:00.000Z",
      { isPinned: true },
    ),
    remark("rmk_2", AMIR, "I will hold the parcel.", "2026-12-21T09:40:00.000Z", {
      parentId: "rmk_1",
      threadRootId: "rmk_1",
    }),
  ];
  let nodes: Node[] = [
    node("tln_2", "Handed to the courier", "2026-12-21T08:30:00.000Z", {
      kind: "fulfilment",
      type: "handed_to_courier",
      confirmable: true,
      actor: AMIR,
    }),
    node("tln_1", "Packed", "2026-12-20T14:00:00.000Z", {
      kind: "fulfilment",
      type: "packed",
      confirmable: true,
      confirmedAt: "2026-12-20T14:05:00.000Z",
      confirmedById: AMIR.id,
      confirmedBy: AMIR,
    }),
  ];
  let history: Change[] = [SETTING];
  let vendors: Vendor[] = [
    vendor("apr_1", {
      key: "translation-main",
      name: "Translation model",
      enabled: true,
      credentialFields: ["apiKey"],
      settings: {
        endpoint: "https://models.example.com/v1",
        model: "sample-1",
        timeoutMs: 30_000,
        pricePerMillionMinor: 200,
        region: "eu",
      },
    }),
    vendor("apr_2", { key: "vision-main", name: "Vision model", purpose: "vision" }),
  ];
  /** Why the server would not keep it: on, without every credential it needs. */
  const incomplete = ({ enabled, credentialFields, requiredCredentialFields }: Vendor) =>
    enabled && requiredCredentialFields.some((field) => !credentialFields.includes(field))
      ? refuse(
          400,
          "VALIDATION_ERROR",
          "automation.provider_credentials_missing",
          "This vendor cannot be switched on without: apiKey.",
        )
      : null;
  const written = (body: Readonly<Record<string, unknown>>, before: Vendor): Vendor => {
    const { credentials, ...rest } = body;
    const typed = Object.entries((credentials ?? {}) as Record<string, string>)
      .filter(([, value]) => value !== "")
      .map(([field]) => field);
    return {
      ...before,
      ...(rest as Partial<Vendor>),
      credentialFields: [...new Set([...before.credentialFields, ...typed])],
      updatedAt: NOW,
    };
  };

  return [
    [
      listLabels,
      (request) => {
        const { ownerType } = request.query;
        const fitting = labels.filter(
          ({ applicableOwnerTypes: on }) => !ownerType || !on.length || on.includes(ownerType),
        );
        const answer = paged("labels", fitting, request);
        return { ...answer, body: { ...(answer.body as object), ownerTypes: OWNER_TYPES } };
      },
    ],
    [
      createLabel,
      ({ body }) => {
        const key = String(body.key);
        if (labels.some((one) => one.key === key)) {
          return refuse(409, "CONFLICT", "label.key_exists", "This key is taken.");
        }
        const made = label(`lbl_${labels.length + 1}`, key, String(body.name), {
          colour: (body.colour as string | null) ?? null,
          applicableOwnerTypes: (body.applicableOwnerTypes as string[]) ?? [],
        });
        labels = [...labels, made];
        return ok(made, 201);
      },
    ],
    [
      deleteLabel,
      ({ params }) => {
        if (!labels.some(({ id }) => id === params.id)) return missing("label.not_found");
        labels = labels.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      updateLabel,
      ({ params, body }) => {
        const found = labels.find(({ id }) => id === params.id);
        if (!found) return missing("label.not_found");
        const words = (body.translations ?? {}) as Record<string, { name: string }>;
        const changed: Label = {
          ...found,
          name: typeof body.name === "string" ? body.name : found.name,
          translations: {
            ...found.translations,
            ...Object.fromEntries(Object.entries(words).map(([code, { name }]) => [code, name])),
          },
          updatedAt: NOW,
        };
        labels = labels.map((one) => (one.id === found.id ? changed : one));
        return ok(changed);
      },
    ],
    [
      listLabelsOnRecord,
      ({ params }) => ok({ labels: onRecord(`${params.ownerType}/${params.ownerId}`) }),
    ],
    [
      applyLabelToRecord,
      ({ params }) => {
        const found = labels.find(({ key }) => key === params.key);
        if (!found) return missing("label.not_found");
        if (found.canApply === false) {
          return refuse(403, "FORBIDDEN", "label.restricted", "This label is kept for others.");
        }
        const owner = `${params.ownerType}/${params.ownerId}`;
        const held = carried.get(owner) ?? [];
        if (!held.some(({ key }) => key === found.key)) {
          carried.set(owner, [...held, { key: found.key, assignedAt: NOW }]);
        }
        return ok({ labels: onRecord(owner) });
      },
    ],
    [
      removeLabelFromRecord,
      ({ params }) => {
        const owner = `${params.ownerType}/${params.ownerId}`;
        carried.set(
          owner,
          (carried.get(owner) ?? []).filter(({ key }) => key !== params.key),
        );
        return ok({ labels: onRecord(owner) });
      },
    ],
    [listLabelOperators, ({ params }) => ok({ userIds: operators.get(params.id!) ?? [] })],
    [
      setLabelOperators,
      ({ params, body }) => {
        operators.set(params.id!, body.userIds as string[]);
        return ok({ userIds: body.userIds });
      },
    ],
    [
      listAutomationProviders,
      () => ok({ providers: vendors, adapters: ADAPTERS, usageCurrency: "EUR" }),
    ],
    [
      createAutomationProvider,
      ({ body }) => {
        if (vendors.some(({ key }) => key === body.key)) {
          const key = "automation.provider_key_exists";
          return refuse(409, "CONFLICT", key, "This key is taken.");
        }
        const made = written(body, vendor(`apr_${vendors.length + 1}`, {}));
        const refused = incomplete(made);
        if (refused) return refused;
        vendors = [...vendors, made];
        return ok({ provider: made }, 201);
      },
    ],
    [
      updateAutomationProvider,
      ({ params, body }) => {
        const found = vendors.find(({ id }) => id === params.id);
        if (!found) return missing("automation.provider_not_found");
        const next = written(body, found);
        const refused = incomplete(next);
        if (refused) return refused;
        vendors = vendors.map((one) => (one === found ? next : one));
        return ok({ provider: next });
      },
    ],
    [
      verifyAutomationProvider,
      ({ params }) => {
        const found = vendors.find(({ id }) => id === params.id);
        if (!found) return missing("automation.provider_not_found");
        const keyless = found.credentialFields.length === 0;
        return ok({
          ok: !keyless,
          billed: !keyless,
          blockedBy: keyless ? "credentials_missing" : null,
          reason: null,
          error: keyless ? "Its API key is not there." : null,
          correlationId: null,
        } satisfies Answer<"verifyAutomationProvider">);
      },
    ],
    [
      deleteAutomationProvider,
      ({ params }) => {
        vendors = vendors.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      getSuggestionQuality,
      () =>
        ok({
          actions: [
            {
              actionKey: "entry.summarise",
              calls: 41,
              accepted: 18,
              edited: 9,
              discarded: 6,
              unknown: 8,
              currencyCode: "EUR",
              costMinorTotal: 82,
              costMinorPerKept: 4,
              costs: [
                { currencyCode: "EUR", costMinorTotal: 82, costMinorPerKept: 4 },
                { currencyCode: "IRT", costMinorTotal: 90_000, costMinorPerKept: 6_000 },
              ],
              // No rate into the reporting currency.
              leftOutCurrencies: ["IRT"],
              meanEditedSimilarity: 71,
            },
          ],
        }),
    ],
    [
      listAssistActions,
      () =>
        ok({
          actions: [
            {
              key: "entry.summarise",
              label: "Summarise this entry",
              description: "Shortens the text for a listing, and adds nothing to it.",
              capability: "content:manage",
              costClass: "small",
              maxSuggestions: 3,
              outputField: "summary",
            },
          ],
        }),
    ],
    [
      recordTimelineNode,
      ({ params, body }) => {
        const made = node(`tln_${nodes.length + 1}`, String(body.type), NOW, {
          kind: String(body.kind),
          type: String(body.type),
          confirmable: body.kind !== "note",
          actor: OPERATOR,
        });
        if (params.targetId === "ord_1") nodes = [made, ...nodes];
        return ok(made, 201);
      },
    ],
    [
      getTimeline,
      (request) => paged("nodes", request.params.targetId === "ord_1" ? nodes : [], request),
    ],
    [
      confirmTimelineNode,
      ({ params }) => {
        const found = nodes.find(({ id }) => id === params.nodeId);
        if (!found) return missing("timeline.node_not_found");
        if (found.confirmedAt) {
          const key = "timeline.already_confirmed";
          return refuse(409, "CONFLICT", key, "This step is already confirmed.");
        }
        const done = { confirmedAt: NOW, confirmedById: OPERATOR.id };
        nodes = nodes.map((one) =>
          one === found ? { ...one, ...done, confirmedBy: OPERATOR } : one,
        );
        return ok(done);
      },
    ],
    // An account's own remarks and changes are the users' screen's to answer.
    [
      { ...listRemarks, path: "/admin/remarks/order/{targetId}" },
      (request) =>
        paged(
          "remarks",
          // The order's own remark is the orders' screen's, read here too.
          [...remarks, ...orderRemarks].filter(
            ({ targetId }) => targetId === request.params.targetId,
          ),
          request,
        ),
    ],
    [
      createRemark,
      ({ params, body }) => {
        const parent = remarks.find(({ id }) => id === body.parentId);
        const made = remark(`rmk_${remarks.length + 1}`, OPERATOR, String(body.body), NOW, {
          targetType: params.targetType!,
          targetId: params.targetId!,
          isPinned: body.isPinned === true,
          parentId: parent?.id ?? null,
          threadRootId: parent ? (parent.threadRootId ?? parent.id) : null,
        });
        remarks = [made, ...remarks];
        return ok({ ...made, mentionsNotDelivered: [] }, 201);
      },
    ],
    [
      updateRemark,
      ({ params, body }) => {
        const found = remarks.find(({ id }) => id === params.id);
        if (!found) return missing("remark.not_found");
        const next: Remark = {
          ...found,
          body: String(body.body ?? found.body),
          isPinned: body.isPinned === undefined ? found.isPinned : body.isPinned === true,
          updatedAt: NOW,
        };
        remarks = remarks.map((one) => (one === found ? next : one));
        return ok({ ...next, mentionsNotDelivered: [] });
      },
    ],
    [
      deleteRemark,
      ({ params }) => {
        if (!remarks.some(({ id }) => id === params.id)) return missing("remark.not_found");
        remarks = remarks.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      getRemarkThread,
      ({ params }) => {
        const found = remarks.find(({ id }) => id === params.id);
        if (!found) return missing("remark.not_found");
        const root = found.threadRootId ?? found.id;
        return ok({
          remarks: remarks
            .filter(({ id, threadRootId }) => id === root || threadRootId === root)
            .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt)),
        });
      },
    ],
    [
      { ...getRecordHistory, path: "/admin/history/setting/{targetId}" },
      (request) =>
        paged("changes", request.params.targetId === "cart_hold_minutes" ? history : [], request),
    ],
    [
      restoreHistoryValue,
      ({ params, body }) => {
        const found = history.find(({ id }) => id === body.changeRecordId);
        if (params.targetType !== "setting") {
          const key = "history.not_restorable";
          return refuse(409, "CONFLICT", key, "This record cannot be put back.");
        }
        if (!found) return missing("history.change_not_found");
        history = [
          {
            ...found,
            id: `chr_${history.length + 2}`,
            batchId: `chb_${history.length + 2}`,
            operation: "RESTORE",
            occurredAt: NOW,
            actorId: OPERATOR.id,
            actor: OPERATOR,
            changes: found.changes.map((change) => ({
              ...change,
              oldValue: change.newValue,
              newValue: change.oldValue,
            })),
          },
          ...history,
        ];
        return ok({ restored: true });
      },
    ],
    [
      searchChangeHistory,
      ({ body }) => {
        const hits = HITS.filter(
          ({ targetType, field, newValue }) =>
            targetType === body.targetType && field === body.field && newValue === body.value,
        );
        return ok({
          hits,
          total: hits.length,
          page: body.page ?? 1,
          pageSize: body.pageSize ?? 20,
        });
      },
    ],
  ];
}
