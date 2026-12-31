import {
  createIpBlock,
  getIpBlockOverview,
  liftIpBlock,
  listIpBlocks,
  listLoginAttempts,
  listSensitiveActions,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Block = Answer<"listIpBlocks">["ipBlocks"][number];
type Attempt = Answer<"listLoginAttempts">["items"][number];

const MARYAM = {
  id: "usr_maryam",
  displayName: "Maryam Hosseini",
  avatarUrl: null,
  deleted: false,
};

const block = (id: string, more: Partial<Block>): Block => ({
  id,
  action: "*",
  cidr: null,
  addressHash: null,
  reason: "",
  note: null,
  offenceCount: 1,
  createdByKind: "SYSTEM",
  createdAt: "2026-12-20T09:20:00.000Z",
  expiresAt: "2099-12-21T11:00:00.000Z",
  liftedAt: null,
  ...more,
});

const seed = (): Block[] => [
  block("blk_1", {
    cidr: "203.0.113.0/24",
    reason: "Repeated panel sign-in tries from one network",
    createdByKind: "OPERATOR",
    createdById: MARYAM.id,
    actor: MARYAM,
  }),
  block("blk_2", {
    addressHash: "3f9ac21e",
    reason: "25 failures in 60 minutes",
    offenceCount: 2,
    expiresAt: "2099-12-22T10:00:00.000Z",
  }),
  block("blk_3", {
    cidr: "198.51.100.0/28",
    reason: "Card testing",
    createdByKind: "OPERATOR",
    createdById: MARYAM.id,
    actor: MARYAM,
    expiresAt: "2026-12-19T10:00:00.000Z",
    liftedAt: "2026-12-18T10:00:00.000Z",
    liftedById: MARYAM.id,
    liftedBy: MARYAM,
    note: "It was the office network",
  }),
];

const attempt = (email: string, at: string, more: Partial<Attempt>): Attempt => ({
  email,
  at,
  context: "admin",
  method: "password",
  success: false,
  ipAddress: "198.51.100.23",
  userAgent:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  signals: [],
  ...more,
});

const attempts: Attempt[] = [
  attempt("admin@example.com", "2026-12-20T10:40:00.000Z", { failureReason: "bad_password" }),
  attempt("root@example.com", "2026-12-20T10:39:00.000Z", { failureReason: "unknown_account" }),
  attempt("sara@example.com", "2026-12-20T09:40:00.000Z", {
    failureReason: "twofa_required",
    method: "webauthn",
    ipAddress: "2001:db8:1:2::9",
  }),
  attempt("negar@example.com", "2026-12-20T09:10:00.000Z", {
    context: "customer",
    success: true,
    signals: ["new_device"],
    ipAddress: "192.0.2.14",
  }),
];

const policies: Answer<"listSensitiveActions"> = {
  countersDegraded: false,
  crossActionThreshold: 60,
  crossActionWindowMinutes: 60,
  actions: [
    {
      key: "auth.sign_in",
      label: "Sign in",
      labelKey: "security.sensitive.auth_sign_in",
      threshold: 25,
      windowMinutes: 60,
      escalationMinutes: [15, 60, 360, 1440, 10080],
      failClosedOnStoreOutage: true,
    },
    {
      key: "engagement.reaction",
      label: "React to content",
      labelKey: "security.sensitive.engagement_reaction",
      threshold: 50,
      windowMinutes: 60,
      escalationMinutes: [15, 60, 360, 1440, 10080],
      failClosedOnStoreOutage: false,
    },
  ],
};

export function securityAnswers(): FixtureAnswer[] {
  let blocks = seed();
  const live = (one: Block) => !one.liftedAt && Date.parse(one.expiresAt) > Date.now();

  return [
    [
      listIpBlocks,
      (request) => {
        const { active, createdByKind, ids } = request.query;
        const wanted = ids?.split(",");
        return paged(
          "ipBlocks",
          blocks.filter(
            (one) =>
              live(one) === (active !== "false") &&
              (!createdByKind || one.createdByKind === createdByKind) &&
              (!wanted || wanted.includes(one.id)),
          ),
          request,
        );
      },
    ],
    [
      getIpBlockOverview,
      () => {
        const overview: Answer<"getIpBlockOverview"> = {
          active: blocks.filter(live).length,
          createdToday: 6,
          createdThisWeek: 14,
          automaticThisWeek: 12,
          manualThisWeek: 2,
          weeklyDailyAverage: 2,
          timeZone: "Asia/Tehran",
          daily: [1, 1, 2, 1, 2, 1, 6].map((count, index) => ({
            date: `2026-12-${14 + index}`,
            automatic: count - (index === 6 ? 2 : 0),
            manual: index === 6 ? 2 : 0,
          })),
        };
        return ok(overview);
      },
    ],
    [
      createIpBlock,
      ({ body }) => {
        const { address, confirm, ...rest } = body;
        if (Boolean(address) === Boolean(rest.cidr)) {
          return refuse(
            400,
            "VALIDATION_ERROR",
            "ip_block.target_exactly_one",
            "Give an address or a range, not both.",
          );
        }
        const cidr = typeof rest.cidr === "string" ? rest.cidr : "";
        const reasons = [
          ...(address === "192.0.2.77" ? ["own_address"] : []),
          ...(cidr && Number(cidr.split("/")[1]) < (cidr.includes(":") ? 32 : 16)
            ? ["very_wide"]
            : []),
        ];
        if (reasons.length > 0 && confirm !== true) {
          return refuse(
            409,
            "CONFLICT",
            "ip_block.must_confirm",
            "This block covers your own address or a very wide range. Confirm it to go on.",
            { reasons },
          );
        }
        const made = block(`blk_${blocks.length + 1}`, {
          ...(rest as Partial<Block>),
          addressHash: address ? "a1b2c3d4" : null,
          createdByKind: "OPERATOR",
          createdById: MARYAM.id,
          actor: MARYAM,
        });
        blocks = [made, ...blocks];
        return ok(made, 201);
      },
    ],
    [
      liftIpBlock,
      ({ params, body }) => {
        const found = blocks.find(({ id }) => id === params.id);
        if (!found)
          return refuse(404, "NOT_FOUND", "ip_block.not_found", "There is no such block.");
        if (found.liftedAt) {
          return refuse(409, "CONFLICT", "ip_block.already_lifted", "Somebody lifted it already.");
        }
        const lifted: Block = {
          ...found,
          note: (body.note as string | undefined) ?? found.note,
          liftedAt: "2026-12-21T08:00:00.000Z",
          liftedById: MARYAM.id,
          liftedBy: MARYAM,
        };
        blocks = blocks.map((one) => (one.id === found.id ? lifted : one));
        return ok(lifted);
      },
    ],
    [
      listLoginAttempts,
      (request) => {
        const { success, context, email } = request.query;
        return paged(
          "items",
          attempts.filter(
            (one) =>
              (!success || String(one.success) === success) &&
              (!context || one.context === context) &&
              (!email || one.email === email.toLowerCase()),
          ),
          request,
        );
      },
    ],
    [listSensitiveActions, () => ok(policies)],
  ];
}
