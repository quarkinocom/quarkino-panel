import {
  absorbUser,
  activateUser,
  changeUserEmail,
  changeUserRole,
  createUser,
  deactivateUser,
  deleteUser,
  deleteUserAddress,
  exportUsers,
  getRecordHistory,
  getUser,
  listPrivacyRequests,
  listRemarks,
  listUserActivity,
  listUserRoles,
  listUsers,
  listUserSessions,
  overrideUserPhone,
  removeUserSecondFactor,
  replaceUserRoles,
  revokeAllUserSessions,
  revokeUserSession,
  unlinkUserIdentity,
  updateUser,
  updateUserRoleGrant,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { file, ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";
import { orderRemarks } from "./screen-orders.ts";

type User = Answer<"getUser">["user"];
type Listed = Answer<"listUsers">["users"][number];
type Held = Answer<"listUserRoles">["roles"][number];
type Session = Answer<"listUserSessions">["sessions"][number];
type Event = Answer<"listUserActivity">["items"][number];
type Change = Answer<"getRecordHistory">["changes"][number];
type Remark = Answer<"listRemarks">["remarks"][number];
type Request = Answer<"listPrivacyRequests">["requests"][number];

const user = (
  id: string,
  firstName: string,
  lastName: string,
  createdAt: string,
  more: Partial<User> = {},
): User => ({
  id: `usr_${id}`,
  firstName,
  lastName,
  email: `${id}@example.com`,
  emailVerifiedAt: createdAt,
  phone: null,
  role: "CUSTOMER",
  status: "ACTIVE",
  locale: "fa",
  marketingConsent: false,
  createdAt,
  lastLoginAt: null,
  addresses: [],
  identities: [],
  counts: { addresses: 0, submissions: 0 },
  ...more,
});

const address = (
  id: string,
  label: string,
  isDefault: boolean,
  more: Partial<User["addresses"][number]> = {},
): User["addresses"][number] => ({
  id,
  label,
  isDefault,
  address1: "12 Sample Street",
  city: "Tehran",
  countryCode: "IR",
  zip: "1234567890",
  ...more,
});

const seed = (): User[] => [
  user("negar", "Negar", "Rezaei", "2025-10-04T08:00:00.000Z", {
    phone: "+989120000000",
    marketingConsent: true,
    lastLoginAt: "2026-12-20T09:10:00.000Z",
    phoneVerifiedAt: "2025-10-07T08:00:00.000Z",
    pendingPhone: { phone: "+989120000009", expiresAt: "2026-12-22T07:10:00.000Z" },
    addresses: [
      address("adr_1", "Home", true, {
        cityName: "Tehran",
        provinceName: "Tehran province",
        phone: "+989120000001",
        secondPhone: "+982100000000",
        latitude: 35.7,
        longitude: 51.4,
      }),
      address("adr_2", "Work", false),
    ],
    counts: { addresses: 2, submissions: 1 },
    identities: [
      {
        provider: "google",
        label: "Google",
        subject: "negar@example.com",
        linkedAt: "2025-10-04T08:00:00.000Z",
        verifiedAt: "2025-10-04T08:00:00.000Z",
        lastSeenAt: null,
      },
    ],
  }),
  user("amir", "Amir", "Kazemi", "2025-03-23T08:00:00.000Z", {
    role: "ADMIN",
    lastLoginAt: "2026-12-20T08:00:00.000Z",
  }),
  user("reza", "Reza", "Akbari", "2024-06-23T08:00:00.000Z", { status: "DISABLED" }),
  user("maryam", "Maryam", "Hosseini", "2026-12-19T08:00:00.000Z", { emailVerifiedAt: null }),
];

const listed = ({
  id,
  email,
  emailVerifiedAt,
  firstName,
  lastName,
  phone,
  role,
  status,
  createdAt,
  lastLoginAt,
}: User): Listed => ({
  id,
  email,
  emailVerifiedAt,
  firstName,
  lastName,
  phone,
  role,
  status,
  createdAt,
  lastLoginAt,
  summaries: summariesOf(id),
});

/** What the shop and the wallets say of somebody: nothing of whoever never bought. */
const summariesOf = (id: string) =>
  id === "usr_negar"
    ? {
        "commerce.orders": {
          count: 7,
          lastPaidAt: "2026-12-20T09:00:00.000Z",
          spend: [
            { currency: "IRT", orders: 6, totalMinor: 12_400_000, refundedMinor: 640_000 },
            { currency: "EUR", orders: 1, totalMinor: 8600, refundedMinor: 0 },
          ],
        },
        "wallet.balances": {
          balances: [
            { currency: "IRT", balanceMinor: 350_000 },
            { currency: "EUR", balanceMinor: 2000 },
          ],
        },
      }
    : {};

const actor = (id: string, displayName: string) => ({
  id,
  displayName,
  avatarUrl: null,
  deleted: false,
});
const SARA = actor("usr_sara", "Sara Mohammadi");

const ROLES: Record<string, [name: string, level: number]> = {
  role_support: ["Support", 40],
  role_content_editor: ["Content editor", 30],
  role_stock_trainee: ["Stock trainee", 10],
};

const held = (id: string, expiresAt: string | null = null): Held => ({
  id,
  key: id.replace("role_", ""),
  name: ROLES[id]?.[0] ?? id,
  level: ROLES[id]?.[1] ?? 0,
  expiresAt,
  expired: false,
});

const CHROME =
  "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

const signedIn = (): Session[] => [
  {
    id: "use_1",
    kind: "device",
    current: false,
    createdAt: "2026-12-20T09:10:00.000Z",
    ipAddress: "192.0.2.10",
    userAgent: CHROME,
  },
  {
    id: "use_2",
    kind: "device",
    current: false,
    createdAt: "2026-12-16T09:10:00.000Z",
    ipAddress: "192.0.2.20",
    userAgent: SAFARI,
  },
];

const events: Event[] = [
  {
    id: "act_1",
    type: "login",
    label: "Signed in with a password",
    at: "2026-12-20T09:10:00.000Z",
    ipAddress: "192.0.2.10",
    userAgent: CHROME,
  },
  {
    id: "act_2",
    type: "email_change",
    label: "Email changed",
    at: "2026-10-20T09:10:00.000Z",
    performedBy: SARA,
  },
];

const changes: Change[] = [
  {
    id: "chg_2",
    batchId: "bat_2",
    operation: "UPDATE",
    occurredAt: "2026-12-17T10:00:00.000Z",
    actorId: SARA.id,
    actorKind: "ADMIN",
    actor: SARA,
    changes: [
      {
        field: "phone",
        label: "Phone",
        valuesRecorded: false,
        oldValue: null,
        newValue: null,
        truncated: false,
      },
    ],
  },
  {
    id: "chg_1",
    batchId: "bat_1",
    operation: "CREATE",
    occurredAt: "2025-10-04T08:00:00.000Z",
    actorId: "system",
    actorKind: "SYSTEM",
    changes: [],
  },
];

const remarks: Remark[] = [
  {
    id: "rem_1",
    targetType: "user",
    targetId: "usr_negar",
    authorId: SARA.id,
    author: SARA,
    body: "Called; we fixed her second address.",
    isPinned: false,
    createdAt: "2026-12-17T10:05:00.000Z",
  },
];

const requests: Request[] = [
  {
    id: "prq_2",
    kind: "export",
    status: "READY",
    subject: "Reza Akbari",
    userId: "usr_reza",
    documentNumber: null,
    requestedAt: "2026-12-14T08:00:00.000Z",
    completedAt: "2026-12-14T08:05:00.000Z",
    dueAt: "2026-12-28T08:05:00.000Z",
    overdue: false,
  },
  {
    id: "prq_1",
    kind: "erasure",
    status: "PENDING",
    subject: null,
    userId: null,
    documentNumber: null,
    requestedAt: "2026-06-11T08:00:00.000Z",
    completedAt: null,
    dueAt: "2026-12-11T08:00:00.000Z",
    overdue: true,
  },
];

export function userAnswers(): FixtureAnswer[] {
  let users = seed();
  let sessions = signedIn();
  let grants: Record<string, Held[]> = {
    usr_negar: [held("role_support", "2027-01-31T20:29:00.000Z"), held("role_stock_trainee")],
  };

  const find = (id: string | undefined) => users.find((one) => one.id === id);
  const missing = () => refuse(404, "NOT_FOUND", "user.not_found", "There is no such account.");
  const named = ({ id, firstName, lastName }: User) => actor(id, `${firstName} ${lastName}`);

  /** A write on one account, which answers the account as it now is. */
  const change =
    (next: (body: Readonly<Record<string, unknown>>) => Partial<User>, more: object = {}) =>
    ({ params, body }: Parameters<FixtureAnswer[1]>[0]) => {
      const found = find(params.id);
      if (!found) return missing();
      const changed = { ...found, ...next(body) };
      users = users.map((one) => (one.id === changed.id ? changed : one));
      return ok({ user: changed, ...more });
    };

  const rolesOf = (one: User): Answer<"listUserRoles"> => ({
    userId: one.id,
    user: named(one),
    roles: grants[one.id] ?? [],
    capabilities: [],
  });

  return [
    [
      exportUsers,
      ({ query: { role, status } }) =>
        file(
          "users.csv",
          [
            "email,role,status",
            ...users
              .filter((one) => (!role || one.role === role) && (!status || one.status === status))
              .map((one) => [one.email, one.role, one.status].join(",")),
          ].join("\n"),
        ),
    ],
    [
      listUsers,
      (request) => {
        const { group, ids, role, status } = request.query;
        const wanted = ids?.split(",");
        return paged(
          "users",
          users
            .filter(
              (one) =>
                (!role || one.role === role) &&
                (!status || one.status === status) &&
                (!wanted || wanted.includes(one.id)) &&
                // Invented: one group has one member here, and the others nobody.
                (!group || (group === "grp_wholesale" && one.id === "usr_negar")),
            )
            .map(listed),
          request,
        );
      },
    ],
    [
      createUser,
      ({ body }) => {
        if (users.some(({ email }) => email === body.email)) {
          return refuse(409, "CONFLICT", "user.email_taken", "This email is already registered.");
        }
        const { emailVerified, ...rest } = body;
        const at = "2026-12-21T08:00:00.000Z";
        const made = user("new", "", "", at, {
          emailVerifiedAt: emailVerified ? at : null,
          ...(rest as Partial<User>),
        });
        users = [...users, made];
        return ok({ user: made }, 201);
      },
    ],
    [
      getUser,
      ({ params }) => {
        const found = find(params.id);
        if (params.id === "usr_merged") {
          return refuse(410, "GONE", "user.merged", "This account was merged into another.", {
            mergedIntoId: "usr_negar",
          });
        }
        return found ? ok({ user: found, summaries: summariesOf(found.id) }) : missing();
      },
    ],
    [
      absorbUser,
      ({ params, body }) => {
        const from = find(body.fromUserId as string);
        if (!find(params.id) || !from) return missing();
        const dryRun = body.dryRun === true;
        if (!dryRun) users = users.filter(({ id }) => id !== from.id);
        return ok({
          absorbed: !dryRun,
          dryRun,
          fromUserId: from.id,
          intoUserId: params.id!,
          moved: { Order: 2, UserNotification: 3, SomethingNewer: 4 },
          steps: { "kernel.contact_details": { addressesMoved: 1 } },
        } satisfies Answer<"absorbUser">);
      },
    ],
    [
      overrideUserPhone,
      change(({ phone }) => ({
        phone: phone as string,
        phoneVerifiedAt: null,
        pendingPhone: null,
      })),
    ],
    [
      removeUserSecondFactor,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        const changed = found.role === "ADMIN";
        return ok({
          user: found,
          changed,
          removed: { authenticator: changed, codes: changed ? 10 : 0, passkeys: 0 },
        });
      },
    ],
    [updateUser, change((body) => body as Partial<User>)],
    [
      changeUserEmail,
      change(({ email, markVerified }) => ({
        email: email as string,
        emailVerifiedAt: markVerified === true ? "2026-12-21T08:00:00.000Z" : null,
      })),
    ],
    [changeUserRole, change(({ role }) => ({ role: role as User["role"] }), { roleKeys: [] })],
    [activateUser, change(() => ({ status: "ACTIVE" }))],
    [deactivateUser, change(() => ({ status: "DISABLED" }))],
    [
      deleteUser,
      ({ params }) => {
        if (!find(params.id)) return missing();
        users = users.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      deleteUserAddress,
      ({ params }) => {
        users = users.map((one) => ({
          ...one,
          addresses: one.addresses.filter(({ id }) => id !== params.addressId),
        }));
        return ok(null, 204);
      },
    ],
    [
      unlinkUserIdentity,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        const left = (found.identities ?? []).filter(
          ({ provider }) => provider !== params.provider,
        );
        if (left.length === found.identities?.length) {
          return refuse(404, "NOT_FOUND", "identity.not_linked", "It is no longer linked.");
        }
        users = users.map((one) => (one.id === found.id ? { ...one, identities: left } : one));
        return ok({
          identities: left.map(({ provider, label, linkedAt, lastSeenAt }) => ({
            provider,
            label,
            linkedAt,
            lastSeenAt,
          })),
        });
      },
    ],
    [
      listUserRoles,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok(rolesOf(found)) : missing();
      },
    ],
    [
      replaceUserRoles,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const before = grants[found.id] ?? [];
        const next = (body.roleIds as string[]).map(
          (id) => before.find((one) => one.id === id) ?? held(id),
        );
        grants = { ...grants, [found.id]: next };
        return ok(rolesOf(found));
      },
    ],
    [
      updateUserRoleGrant,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        grants = {
          ...grants,
          [found.id]: (grants[found.id] ?? []).map((one) =>
            one.id === params.roleId ? { ...one, expiresAt: body.expiresAt as string | null } : one,
          ),
        };
        return ok(rolesOf(found));
      },
    ],
    [
      listUserSessions,
      (request) => {
        const found = find(request.params.id);
        if (!found) return missing();
        const page = paged("sessions", found.id === "usr_negar" ? sessions : [], request);
        return ok({ ...(page.body as object), user: named(found) });
      },
    ],
    [
      revokeUserSession,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        sessions = sessions.filter(({ id }) => id !== params.sessionId);
        return ok({ revoked: 1, user: named(found) });
      },
    ],
    [
      revokeAllUserSessions,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        const revoked = sessions.length;
        sessions = [];
        return ok({ revoked, user: named(found) });
      },
    ],
    [
      listUserActivity,
      (request) => {
        const found = find(request.params.id);
        if (!found) return missing();
        const page = paged("items", found.id === "usr_negar" ? events : [], request);
        return ok({ ...(page.body as object), user: named(found) });
      },
    ],
    [
      getRecordHistory,
      (request) =>
        paged("changes", request.params.targetId === "usr_negar" ? changes : [], request),
    ],
    [
      listRemarks,
      (request) =>
        paged(
          "remarks",
          [...remarks, ...orderRemarks].filter(
            ({ targetType, targetId }) =>
              targetType === request.params.targetType && targetId === request.params.targetId,
          ),
          request,
        ),
    ],
    [listPrivacyRequests, (request) => paged("requests", requests, request)],
  ];
}
