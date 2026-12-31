import {
  addDepartmentMember,
  createDepartment,
  createOrganization,
  createOrganizationInvitation,
  deleteDepartment,
  deleteOrganization,
  getCurrentAdmin,
  getDepartment,
  getOrganization,
  issueStorefrontKey,
  listAssignableRoles,
  listDepartmentMembers,
  listDepartments,
  listOrganizationInvitations,
  listOrganizationMembers,
  listMyOrganizations,
  listOrganizations,
  listStorefrontKeys,
  removeDepartmentMember,
  removeOrganizationMember,
  revokeOrganizationInvitation,
  revokeStorefrontKey,
  updateDepartment,
  updateDepartmentMember,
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

type Team = Row<"listDepartments", "departments">;
type TeamMember = Row<"listDepartmentMembers", "members">;
type Role = Row<"listAssignableRoles", "roles">;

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

const team = (key: string, fa: string, en: string, more: Partial<Team> = {}): Team => ({
  id: `dep_${key}`,
  key,
  name: { fa, en },
  description: null,
  isActive: true,
  memberCount: 0,
  sortOrder: 0,
  createdAt: "2026-10-01T08:00:00.000Z",
  updatedAt: "2026-10-01T08:00:00.000Z",
  ...more,
});

const onTeam = (userId: string, name: string, more: Partial<TeamMember> = {}): TeamMember => ({
  userId,
  firstName: name.split(" ")[0]!,
  lastName: name.split(" ")[1] ?? null,
  email: `${userId}@example.test`,
  isLead: false,
  inForce: true,
  membershipStatus: "ACTIVE",
  createdAt: "2026-10-02T08:00:00.000Z",
  updatedAt: "2026-10-02T08:00:00.000Z",
  ...more,
});

/** The one team that holds work: it is neither switched off nor deleted without an answer. */
const BUSY = "dep_support";

const ROLES: Role[] = [
  { key: "content_editor", name: "Editor", level: 40 },
  { key: "support", name: "Support", level: 40 },
].map((role) => ({
  id: `role_${role.key}`,
  description: null,
  isSystem: true,
  label: role.name,
  labelKey: `role.seed.${role.key}.name`,
  localizedDescription: null,
  ...role,
}));

export function organizationAnswers(): FixtureAnswer[] {
  let orgs = seedOrgs();
  const members = seedMembers();
  const invitations = seedInvitations();
  const keys = seedKeys();
  let made = 0;
  let teams = [
    team("support", "پشتیبانی", "Support", {
      sortOrder: 10,
      description: { en: "Answers customers’ questions" },
    }),
    team("accounts", "حسابداری", "Accounts", { sortOrder: 30 }),
    team("autumn_fair", "نمایشگاه پاییز", "Autumn fair", { sortOrder: 40, isActive: false }),
  ];
  const teamMembers: Record<string, TeamMember[]> = {
    [BUSY]: [
      onTeam("user_amir", "Amir Kazemi", { isLead: true }),
      onTeam("user_ali", "Ali Nouri", { inForce: false, membershipStatus: "SUSPENDED" }),
    ],
  };
  const noTeam = () => refuse(404, "NOT_FOUND", "department.not_found", "Department not found.");
  const teamOf = (id: string | undefined) => {
    const found = teams.find((one) => one.id === id);
    return found && { ...found, memberCount: teamMembers[found.id]?.length ?? 0 };
  };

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
    [
      getCurrentAdmin,
      () =>
        ok({
          id: "usr_fixture",
          role: "SUPER_ADMIN",
          level: 100,
          organization: { id: "org_north", key: "north", name: "North branch", isRoot: true },
        }),
    ],
    [listAssignableRoles, (request) => paged("roles", ROLES, request)],
    [
      listDepartments,
      (request) =>
        paged(
          "departments",
          teams.map((one) => teamOf(one.id)!),
          request,
        ),
    ],
    [
      createDepartment,
      ({ body }) => {
        if (teams.some(({ key }) => key === body.key)) {
          return refuse(
            409,
            "CONFLICT",
            "department.key_taken",
            `This organization already has a department with the key “${String(body.key)}”.`,
          );
        }
        const created = team(String(body.key), "", "", body as Partial<Team>);
        teams = [...teams, created];
        return ok({ department: created }, 201);
      },
    ],
    [
      getDepartment,
      ({ params }) => {
        const department = teamOf(params.id);
        return department ? ok({ department }) : noTeam();
      },
    ],
    [
      updateDepartment,
      ({ params, body }) => {
        const found = teamOf(params.id);
        if (!found) return noTeam();
        const { reassignTo, ...rest } = body;
        if (found.id === BUSY && rest.isActive === false && !reassignTo) {
          return refuse(
            409,
            "CONFLICT",
            "department.has_open_work",
            "This department still holds 12 open item(s). Name another active department to move them to, or close them first.",
          );
        }
        const department: Team = { ...found, ...(rest as Partial<Team>) };
        teams = teams.map((one) => (one.id === found.id ? department : one));
        return ok({ department });
      },
    ],
    [
      deleteDepartment,
      ({ params }) => {
        if (!teamOf(params.id)) return noTeam();
        if (params.id === BUSY) {
          return refuse(
            409,
            "CONFLICT",
            "department.in_use",
            "This department is still used by 42 record(s). Move them to another department, or deactivate this one instead.",
          );
        }
        teams = teams.filter(({ id }) => id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      listDepartmentMembers,
      (request) => paged("members", teamMembers[request.params.id!] ?? [], request),
    ],
    [
      addDepartmentMember,
      ({ params, body }) => {
        const own = teamMembers[params.id!] ?? [];
        const known = Object.values(members)
          .flat()
          .find(({ userId }) => userId === body.userId);
        const added = onTeam(String(body.userId), known?.user?.displayName ?? "", {
          isLead: body.isLead === true,
        });
        teamMembers[params.id!] = [...own, added];
        return ok({ member: added }, 201);
      },
    ],
    [
      updateDepartmentMember,
      ({ params, body }) => {
        const own = teamMembers[params.id!] ?? [];
        const found = own.find(({ userId }) => userId === params.userId);
        if (!found) return noTeam();
        const changed = { ...found, isLead: body.isLead === true };
        teamMembers[params.id!] = own.map((one) => (one === found ? changed : one));
        return ok({ member: changed });
      },
    ],
    [
      removeDepartmentMember,
      ({ params }) => {
        teamMembers[params.id!] = (teamMembers[params.id!] ?? []).filter(
          ({ userId }) => userId !== params.userId,
        );
        return ok(null, 204);
      },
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
        if (found.status === "ACTIVE") {
          return refuse(
            409,
            "CONFLICT",
            "organization.suspend_before_deleting",
            "Suspend this organization before deleting it.",
          );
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
        if (own.some((one) => one.email === body.email && one.status === "PENDING")) {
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
