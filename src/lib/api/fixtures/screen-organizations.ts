import {
  createOrganization,
  createOrganizationInvitation,
  deleteOrganization,
  getOrganization,
  issueStorefrontKey,
  listOrganizationInvitations,
  listOrganizationMembers,
  listMyOrganizations,
  listOrganizations,
  listStorefrontKeys,
  removeOrganizationMember,
  revokeOrganizationInvitation,
  revokeStorefrontKey,
  updateOrganization,
  updateOrganizationMember,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";
import { FIXTURE_WORKSPACES } from "./workspaces.ts";

type Org = NonNullable<Answer<"getOrganization">["organization"]>;
type Member = Row<"listOrganizationMembers", "members">;
type Invitation = Row<"listOrganizationInvitations", "invitations">;
type StorefrontKey = Row<"listStorefrontKeys", "storefrontKeys">;

const org = (id: string, key: string, name: string, more: Partial<Org> = {}): Org => ({
  id,
  key,
  name,
  status: "ACTIVE",
  isRoot: false,
  memberCount: 0,
  legalName: null,
  registrationNumber: null,
  vatId: null,
  vatIdCountry: null,
  contactEmail: null,
  contactPhone: null,
  createdAt: "2025-06-23T08:00:00.000Z",
  ...more,
});

const member = (
  userId: string,
  displayName: string,
  roleKey: string | null,
  more: Partial<Member> = {},
): Member => ({
  userId,
  email: `${userId}@example.test`,
  firstName: displayName.split(" ")[0],
  lastName: displayName.split(" ")[1] ?? null,
  roleId: roleKey ? `role_${roleKey}` : null,
  roleKey,
  status: "ACTIVE",
  effectiveStatus: "ACTIVE",
  expired: false,
  expiresAt: null,
  user: { id: userId, displayName, avatarUrl: null, deleted: false },
  createdAt: "2025-06-24T08:00:00.000Z",
  ...more,
});

/** Invented organisations and people: nothing here is anybody's. */
const seedOrgs = (): Org[] => [
  org("org_root", "root", "Sample Store", {
    isRoot: true,
    memberCount: 4,
    contactEmail: "hello@example.test",
    createdAt: "2024-10-03T08:00:00.000Z",
  }),
  org("org_north", "north", "North branch", {
    memberCount: 3,
    legalName: "North Trading",
    contactEmail: "north@example.test",
  }),
  org("org_south", "south", "South branch", { status: "SUSPENDED", memberCount: 1 }),
  org("org_old", "old-shop", "Old shop", { status: "ARCHIVED" }),
];

const seedMembers = (): Record<string, Member[]> => ({
  org_root: [member("user_root_1", "Root Admin", "developer")],
  org_north: [
    member("user_amir", "Amir Kazemi", "support"),
    member("user_sara", "Sara Mohammadi", "content_editor", {
      expiresAt: "2027-03-20T20:29:00.000Z",
    }),
    member("user_ali", "Ali Nouri", null, { status: "SUSPENDED", effectiveStatus: "SUSPENDED" }),
  ],
  org_south: [member("user_zahra", "Zahra Karimi", "support")],
});

const invitation = (id: string, email: string, status: Invitation["status"]): Invitation => ({
  id,
  email,
  roleId: "role_content_editor",
  roleKey: "content_editor",
  status,
  acceptedAt: null,
  expiresAt: status === "EXPIRED" ? "2026-11-01T00:00:00.000Z" : "2027-01-24T00:00:00.000Z",
  createdAt: "2026-12-18T08:00:00.000Z",
});

const seedInvitations = (): Record<string, Invitation[]> => ({
  org_north: [
    invitation("inv_1", "maryam@example.test", "PENDING"),
    invitation("inv_2", "negar@example.test", "EXPIRED"),
  ],
});

const storefrontKey = (
  id: string,
  label: string,
  state: StorefrontKey["status"],
): StorefrontKey => ({
  id,
  label,
  key: `sf_example_${id}`,
  status: state,
  createdAt: "2025-06-25T08:00:00.000Z",
  revokedAt: state === "REVOKED" ? "2026-01-01T00:00:00.000Z" : null,
});

const seedKeys = (): Record<string, StorefrontKey[]> => ({
  org_north: [
    storefrontKey("sfk_1", "Main site", "ACTIVE"),
    storefrontKey("sfk_2", "Old", "REVOKED"),
  ],
});

export function organizationAnswers(): FixtureAnswer[] {
  let orgs = seedOrgs();
  const members = seedMembers();
  const invitations = seedInvitations();
  const keys = seedKeys();
  let made = 0;

  const missing = () =>
    refuse(404, "NOT_FOUND", "organizations.not_found", "There is no such organisation.");
  const find = (id: string | undefined) => orgs.find((one) => one.id === id);
  const keep = (next: Org): Org => {
    orgs = orgs.map((one) => (one.id === next.id ? next : one));
    return next;
  };
  const counted = (id: string): Org => {
    const found = find(id)!;
    return keep({ ...found, memberCount: (members[id] ?? []).length });
  };
  const takenKey = (key: unknown, except?: string) =>
    typeof key === "string" && orgs.some((one) => one.key === key && one.id !== except);
  const keyTaken = () =>
    refuse(
      409,
      "CONFLICT",
      "organizations.key_taken",
      "Another organisation has or had this key. Keys are never given out again.",
    );

  return [
    [
      listMyOrganizations,
      () =>
        ok({
          organizations: FIXTURE_WORKSPACES.map(({ id, name }, index) => ({
            id: `org_${id}`,
            key: id,
            name,
            isRoot: index === 0,
            roleId: null,
            status: "ACTIVE" as const,
          })),
        }),
    ],
    [listOrganizations, (request) => paged("organizations", orgs, request)],
    [
      getOrganization,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ organization: found }) : missing();
      },
    ],
    [
      createOrganization,
      ({ body }) => {
        if (takenKey(body.key)) return keyTaken();
        made += 1;
        const created = org(`org_new_${made}`, String(body.key), String(body.name), {
          ...(body as Partial<Org>),
          createdAt: "2026-12-20T08:00:00.000Z",
        });
        orgs = [...orgs, created];
        return ok({ organization: created }, 201);
      },
    ],
    [
      updateOrganization,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (takenKey(body.key, found.id)) return keyTaken();
        return ok({ organization: keep({ ...found, ...(body as Partial<Org>) }) });
      },
    ],
    [
      deleteOrganization,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (found.status !== "SUSPENDED") {
          return refuse(409, "CONFLICT", "organizations.not_suspended", "Suspend it first.");
        }
        orgs = orgs.filter((one) => one.id !== found.id);
        return ok({ deleted: true });
      },
    ],
    [
      listOrganizationMembers,
      (request) => paged("members", members[request.params.id!] ?? [], request),
    ],
    [
      updateOrganizationMember,
      ({ params, body }) => {
        const own = members[params.id!] ?? [];
        const found = own.find((one) => one.userId === params.userId);
        if (!found) return missing();
        const next: Member = { ...found, ...(body as Partial<Member>) };
        if (body.status) next.effectiveStatus = body.status as Member["effectiveStatus"];
        if (body.roleId !== undefined) {
          next.roleKey = body.roleId ? String(body.roleId).replace(/^role_/, "") : null;
        }
        members[params.id!] = own.map((one) => (one.userId === next.userId ? next : one));
        return ok({ member: next });
      },
    ],
    [
      removeOrganizationMember,
      ({ params }) => {
        const own = members[params.id!] ?? [];
        if (!own.some((one) => one.userId === params.userId)) return missing();
        members[params.id!] = own.filter((one) => one.userId !== params.userId);
        counted(params.id!);
        return ok({ removed: true });
      },
    ],
    [
      listOrganizationInvitations,
      (request) => paged("invitations", invitations[request.params.id!] ?? [], request),
    ],
    [
      createOrganizationInvitation,
      ({ params, body }) => {
        if (!find(params.id)) return missing();
        const own = invitations[params.id!] ?? [];
        if (own.some((one) => one.email === body.email && one.status !== "REVOKED")) {
          return refuse(
            409,
            "CONFLICT",
            "memberships.invitation_pending",
            "There is already an invitation to this address.",
          );
        }
        const sent = invitation(`inv_${own.length + 10}`, String(body.email), "PENDING");
        invitations[params.id!] = [sent, ...own];
        return ok({ invitation: sent }, 201);
      },
    ],
    [
      revokeOrganizationInvitation,
      ({ params }) => {
        const own = invitations[params.id!] ?? [];
        const found = own.find((one) => one.id === params.invitationId);
        if (!found) return missing();
        const revoked: Invitation = { ...found, status: "REVOKED" };
        invitations[params.id!] = own.map((one) => (one.id === revoked.id ? revoked : one));
        return ok({ invitation: revoked });
      },
    ],
    [
      listStorefrontKeys,
      (request) => paged("storefrontKeys", keys[request.params.id!] ?? [], request),
    ],
    [
      issueStorefrontKey,
      ({ params, body }) => {
        if (!find(params.id)) return missing();
        const own = keys[params.id!] ?? [];
        const issued = storefrontKey(`sfk_${own.length + 10}`, String(body.label), "ACTIVE");
        keys[params.id!] = [issued, ...own];
        return ok({ storefrontKey: issued }, 201);
      },
    ],
    [
      revokeStorefrontKey,
      ({ params }) => {
        const own = keys[params.id!] ?? [];
        const found = own.find((one) => one.id === params.keyId);
        if (!found) return missing();
        const revoked: StorefrontKey = {
          ...found,
          status: "REVOKED",
          revokedAt: "2026-12-20T08:00:00.000Z",
        };
        keys[params.id!] = own.map((one) => (one.id === revoked.id ? revoked : one));
        return ok({ storefrontKey: revoked });
      },
    ],
  ];
}
