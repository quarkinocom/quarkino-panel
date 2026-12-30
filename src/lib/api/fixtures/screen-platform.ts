import {
  applyLabelToRecord,
  confirmTimelineNode,
  createLabel,
  createRemark,
  deleteLabel,
  deleteRemark,
  getRecordHistory,
  getRemarkThread,
  getTimeline,
  listLabelOperators,
  listLabels,
  listLabelsOnRecord,
  listRemarks,
  removeLabelFromRecord,
  restoreHistoryValue,
  searchChangeHistory,
  setLabelOperators,
  updateLabel,
  updateRemark,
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
type Actor = NonNullable<Remark["author"]>;

const NOW = "2026-12-21T09:58:00.000Z";
const OPERATOR: Actor = {
  id: "usr_fixture",
  displayName: "Fixture Operator",
  avatarUrl: null,
  deleted: false,
};
const AMIR: Actor = { ...OPERATOR, id: "usr_amir", displayName: "Amir Kazemi" };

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

  return [
    [
      listLabels,
      (request) => {
        const answer = paged("labels", labels, request);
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
