import {
  getOrganization,
  listOrganizationInvitations,
  listOrganizationMembers,
  listOrganizations,
  listStorefrontKeys,
  updateOrganization,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDate } from "@/lib/format";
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
  RecordSource,
  TableBlockBinding,
} from "@/lib/pages/binding";
import { roleKeyName } from "@/screens/roles/system-roles";

import { atRoot, outranks, type Acting } from "./acting";
import { DeleteOrganizationDialog } from "./DeleteOrganizationDialog";
import { InviteDialog } from "./InviteDialog";
import { assignable, NO_ROLE, roleIdOf } from "./roles";
import { SwitchHere } from "./SwitchHere";
import { TeamHandoverDialog, TeamInUseDialog } from "./team-dialogs";
import {
  team,
  teamActions,
  teamAdd,
  teamDelete,
  teamEdit,
  teamForm,
  teamName,
  teamOff,
  teamRemove,
  teams,
  type Team,
} from "./teams";

type Listed = Row<"listOrganizations", "organizations">;
type Org = NonNullable<Answer<"getOrganization">["organization"]>;
type Member = Row<"listOrganizationMembers", "members">;
type Invitation = Row<"listOrganizationInvitations", "invitations">;
type StorefrontKey = Row<"listStorefrontKeys", "storefrontKeys">;
type Created = Body<"createOrganization">;
type Changes = Body<"updateOrganization">;
type MemberChanges = Body<"updateOrganizationMember">;

type Standing = Pick<Org, "status" | "isRoot">;

/** The root organisation is never suspended, archived or deleted. */
const suspendable = (org: Standing) => !org.isRoot && org.status !== "SUSPENDED";
const dormant = (org: Standing) => !org.isRoot && org.status !== "ACTIVE";
const archivable = (org: Standing) => !org.isRoot && org.status === "ACTIVE";

const status = (org: Standing, { words }: Reading): Chip =>
  org.status === "ACTIVE"
    ? { label: words("active"), tone: "success" }
    : org.status === "SUSPENDED"
      ? { label: words("suspended"), tone: "warning" }
      : { label: words("archived"), tone: "neutral" };

const standing = (org: Standing, reading: Reading): Chip[] => [
  status(org, reading),
  ...(org.isRoot ? [{ label: reading.words("root"), tone: "info" as const }] : []),
];

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listOrganizations,
  rowId: (org) => org.id,
  rowName: (org) => org.name,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  columns: {
    name: {
      value: (org, { words }) => ({
        title: org.name,
        subtitle: org.isRoot ? words("root-sub") : null,
      }),
      sort: "name",
    },
    key: { value: (org) => org.key, sort: "key" },
    status: { value: standing },
    members: { value: (org) => org.memberCount },
    contact: { value: (org) => org.contactEmail },
    created: { value: (org) => org.createdAt, sort: "createdAt" },
  },
};

const whoIs = (member: Member) =>
  member.user?.displayName ||
  [member.firstName, member.lastName].filter(Boolean).join(" ") ||
  member.email ||
  member.userId;

const roleOf = (roleKey: string | null | undefined, { words }: Reading): Chip =>
  roleKey
    ? { label: roleKeyName(roleKey, words), tone: "neutral" }
    : { label: words("no-role"), tone: "neutral" };

const membersFor = (acting: Acting): TableBlockBinding<Member> => ({
  kind: "table",
  operation: listOrganizationMembers,
  rowId: (member) => member.userId,
  rowName: whoIs,
  empty: "no-members",
  columns: {
    who: { value: (member) => ({ title: whoIs(member), subtitle: member.email }) },
    role: {
      value: (member, reading) => [
        roleOf(member.roleKey, reading),
        // Nothing the server says: read off the role, the membership and the setting.
        ...(acting.membersReachPanel &&
        member.effectiveStatus === "ACTIVE" &&
        acting.roles?.get(member.roleId ?? "")?.opensPanel
          ? [{ label: reading.words("opens-panel"), tone: "success" as const }]
          : []),
      ],
    },
    status: {
      value: (member, { words }): Chip =>
        member.expired
          ? { label: words("expired"), tone: "neutral" }
          : member.effectiveStatus === "ACTIVE"
            ? { label: words("active"), tone: "success" }
            : member.effectiveStatus === "INVITED"
              ? { label: words("invited"), tone: "info" }
              : { label: words("suspended"), tone: "warning" },
    },
    until: { value: (member) => member.expiresAt },
    since: { value: (member) => member.createdAt, sort: "createdAt" },
  },
});

const invitations: TableBlockBinding<Invitation> = {
  kind: "table",
  operation: listOrganizationInvitations,
  rowId: (invitation) => invitation.id,
  rowName: (invitation) => invitation.email,
  empty: "no-invitations",
  columns: {
    email: { value: (invitation) => invitation.email },
    role: { value: (invitation, reading) => roleOf(invitation.roleKey, reading) },
    status: {
      value: (invitation, { words }): Chip =>
        invitation.status === "PENDING"
          ? { label: words("pending"), tone: "info" }
          : invitation.status === "ACCEPTED"
            ? { label: words("accepted"), tone: "success" }
            : invitation.status === "EXPIRED"
              ? { label: words("expired"), tone: "warning" }
              : { label: words("revoked"), tone: "neutral" },
    },
    exp: { value: (invitation) => invitation.expiresAt, sort: "expiresAt" },
    sent: { value: (invitation) => invitation.createdAt, sort: "createdAt" },
  },
};

const keys: TableBlockBinding<StorefrontKey> = {
  kind: "table",
  operation: listStorefrontKeys,
  rowId: (key) => key.id,
  rowName: (key) => key.label,
  empty: "no-keys",
  columns: {
    label: { value: (key) => key.label, sort: "label" },
    key: { value: (key) => key.key },
    status: {
      value: (key, { words }): Chip =>
        key.status === "ACTIVE"
          ? { label: words("active"), tone: "success" }
          : { label: words("revoked"), tone: "neutral" },
    },
    created: { value: (key) => key.createdAt, sort: "createdAt" },
    revoked: { value: (key) => key.revokedAt },
  },
};

const detailFor = (acting: Acting): RecordBinding<Org> => ({
  kind: "record",
  source: {
    operation: getOrganization,
    pick: (answer: Answer<"getOrganization">) => answer.organization,
  },
  title: (org) => org.name,
  subtitle: (org, { words, locale }) =>
    words("detail-sub", {
      key: org.key,
      count: org.memberCount,
      date: formatDate(org.createdAt, { locale }),
    }),
  chips: standing,
  blocks: {
    "overview.particulars": {
      kind: "fields",
      rows: {
        name: { value: (org: Org) => org.name },
        key: { value: (org: Org) => org.key },
        "legal-name": { value: (org: Org) => org.legalName },
        "registration-number": { value: (org: Org) => org.registrationNumber },
        "vat-id": { value: (org: Org) => org.vatId },
        "vat-id-country": { value: (org: Org) => org.vatIdCountry },
        "contact-email": { value: (org: Org) => org.contactEmail },
        "contact-phone": { value: (org: Org) => org.contactPhone },
        status: { value: status },
      },
    },
    "overview.danger-zone": {
      kind: "callout",
      when: (org: Org) => atRoot(acting) && suspendable(org),
    },
    "members.members": membersFor(acting),
    "invitations.invitations": invitations,
    "storefront-keys.keys": keys,
    "teams.switch-to-this-organisation-to-see-its-teams": {
      kind: "custom",
      Component: SwitchHere,
    },
    "teams.teams": teams,
  },
});

const identity: FieldBindings = {
  name: { name: "name", rules: { maxLength: 160 } },
  legal: { name: "legalName", rules: { maxLength: 200 } },
  reg: { name: "registrationNumber", rules: { maxLength: 64 } },
  vat: { name: "vatId", rules: { maxLength: 64 } },
  email: { name: "contactEmail", rules: { maxLength: 254 }, autocomplete: "off" },
  phone: { name: "contactPhone", rules: { maxLength: 32 } },
};

const STATUSES = { active: "ACTIVE", suspended: "SUSPENDED", archived: "ARCHIVED" } as const;
const KEY = { pattern: "^[a-z0-9][a-z0-9_-]{1,62}$", maxLength: 63 };

/** A box left empty is cleared, which the contract says as `null`. */
const optional = (value: unknown) => text(value) || null;

const create: FormBinding<Org> = {
  kind: "form",
  fields: {
    ...identity,
    key: { name: "key", rules: KEY, errors: ["organization.key_already_exists"] },
    status: { name: "status", values: STATUSES },
    vatc: { name: "vatIdCountry", rules: { minLength: 2, maxLength: 2 } },
  },
  initial: { status: "ACTIVE" },
  request: (values: FormValues) => ({
    body: {
      name: text(values.name),
      key: text(values.key),
      ...(values.status ? { status: values.status as Created["status"] } : {}),
      ...(text(values.legalName) && { legalName: text(values.legalName) }),
      ...(text(values.registrationNumber) && {
        registrationNumber: text(values.registrationNumber),
      }),
      ...(text(values.vatId) && { vatId: text(values.vatId) }),
      ...(text(values.vatIdCountry) && { vatIdCountry: text(values.vatIdCountry).toUpperCase() }),
      ...(text(values.contactEmail) && { contactEmail: text(values.contactEmail) }),
      ...(text(values.contactPhone) && { contactPhone: text(values.contactPhone) }),
    } satisfies Created,
  }),
  after: (created: Answer<"createOrganization">, tools) =>
    tools.go("detail", { id: created.organization.id }),
};

const thisOrganization: RecordSource<Org> = {
  operation: getOrganization,
  pick: (answer: Answer<"getOrganization">) => answer.organization,
};

/** The same details on an organisation that exists: its status, and a key that may change. */
const edit: FormBinding<Org> = {
  kind: "form",
  blocks: {
    "key-and-status": {
      kind: "fields",
      source: thisOrganization,
      rows: { key: { value: (org: Org) => org.key }, status: { value: status } },
    },
  },
  fields: {
    ...identity,
    key: { name: "key", rules: KEY, errors: ["organization.key_already_exists"] },
    status: { name: "status", values: STATUSES },
  },
  request: () => {
    throw new Error("The edit page never creates.");
  },
  edit: {
    source: thisOrganization,
    operation: updateOrganization,
    name: (org) => org.name,
    initial: (org) => ({
      status: org.status,
      name: org.name,
      key: org.key,
      legalName: org.legalName,
      registrationNumber: org.registrationNumber,
      vatId: org.vatId,
      contactEmail: org.contactEmail,
      contactPhone: org.contactPhone,
    }),
    request: (values, params, org) => ({
      params: { id: params.id ?? org.id },
      body: {
        name: text(values.name),
        // Only what changed: the key and the status are a platform administrator's,
        // and sending them back as they were would be refused for everyone else.
        ...(text(values.key) && text(values.key) !== org.key && { key: text(values.key) }),
        ...(values.status && values.status !== org.status
          ? { status: values.status as Changes["status"] }
          : {}),
        legalName: optional(values.legalName),
        registrationNumber: optional(values.registrationNumber),
        vatId: optional(values.vatId),
        contactEmail: optional(values.contactEmail),
        contactPhone: optional(values.contactPhone),
      } satisfies Changes,
    }),
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

const setStatus = (next: NonNullable<Changes["status"]>) => ({
  kind: "confirm" as const,
  request: ({ id }: Standing & { id: string }) => ({
    params: { id },
    body: { status: next } satisfies Changes,
  }),
});

const memberRole: FormDialogBinding<Member> = {
  kind: "form",
  fields: { role: { name: "roleId", values: { "no-role": NO_ROLE }, choices: assignable() } },
  initial: (member) => ({ roleId: member.roleId ?? NO_ROLE }),
  request: ({ roleId: role }, _page, member) => ({
    params: { userId: member.userId },
    body: { roleId: roleIdOf(role) } satisfies MemberChanges,
  }),
};

const memberUntil: FormDialogBinding<Member> = {
  kind: "form",
  fields: { until: { name: "expiresAt" } },
  initial: (member) => ({ expiresAt: member.expiresAt }),
  request: ({ expiresAt }, _page, member) => ({
    params: { userId: member.userId },
    // Empty means no end, which the contract says as `null`.
    body: { expiresAt: text(expiresAt) || null } satisfies MemberChanges,
  }),
};

const issueKey: FormDialogBinding<Org> = {
  kind: "form",
  fields: { label: { name: "label", rules: { maxLength: 120 } } },
  request: ({ label }, _page, org) => ({
    params: { id: org.id },
    body: { label: text(label) } satisfies Body<"issueStorefrontKey">,
  }),
};

/** What the menu of a member's row does asks for a rank above theirs. */
const above =
  (acting: Acting, own: (member: Member) => boolean = () => true) =>
  (member: Member) =>
    outranks(acting, member.roleId) && own(member);
/** An organisation's status is changed by the instance alone. */
const ofInstance = (acting: Acting, own: (org: Standing) => boolean) => (org: Standing) =>
  atRoot(acting) && own(org);

export const bindingFor = (acting: Acting): PageBinding => ({
  recordName: (one: Org | Team) =>
    typeof one.name === "string" ? one.name : teamName(one as Team, { locale: "en" }),
  views: { list, detail: detailFor(acting), form: create, edit, team, teamForm, teamEdit },
  actions: {
    ...teamActions,
    suspend: { when: ofInstance(acting, suspendable) },
    archive: { when: ofInstance(acting, archivable) },
    reactivate: { when: ofInstance(acting, dormant) },
    delete: { when: ofInstance(acting, dormant) },
    invite: { when: (org: Org) => org.status === "ACTIVE" },
    "new-invitation": { when: (org: Org) => org.status === "ACTIVE" },
    "this-person-s-page": {
      href: ({ userId, user }: Member, _page, { person }) =>
        user?.deleted ? null : person(userId),
    },
    "change-role": { when: above(acting) },
    "set-an-end-date": { when: above(acting) },
    "member-suspend": { when: above(acting, ({ status: now }) => now === "ACTIVE") },
    "remove-from-organisation": { when: above(acting) },
    "member-reactivate": {
      when: above(acting, ({ status: now }) => now === "SUSPENDED"),
      request: (member: Member) => ({
        params: { userId: member.userId },
        body: { status: "ACTIVE" } satisfies MemberChanges,
      }),
    },
    "revoke-invitation": {
      when: (invitation: Invitation) =>
        invitation.status === "PENDING" || invitation.status === "EXPIRED",
    },
    "copy-key": { copies: ({ key }: StorefrontKey) => key },
    revoke: { when: (key: StorefrontKey) => key.status === "ACTIVE" },
  },
  dialogs: {
    suspend: setStatus("SUSPENDED"),
    archive: setStatus("ARCHIVED"),
    reactivate: setStatus("ACTIVE"),
    delete: { kind: "custom", Component: DeleteOrganizationDialog },
    invite: { kind: "custom", Component: InviteDialog },
    // The same dialog opens as this one where there is no role to give.
    inviteNoRole: { kind: "custom", Component: InviteDialog },
    revokeInvite: {
      kind: "confirm",
      request: ({ id }: Invitation) => ({ params: { invitationId: id } }),
    },
    memberRole,
    memberUntil,
    memberSuspend: {
      kind: "confirm",
      request: ({ userId }: Member) => ({
        params: { userId },
        body: { status: "SUSPENDED" } satisfies MemberChanges,
      }),
    },
    memberRemove: {
      kind: "confirm",
      request: ({ userId }: Member) => ({ params: { userId } }),
    },
    issueKey,
    revokeKey: {
      kind: "confirm",
      request: ({ id }: StorefrontKey) => ({ params: { keyId: id } }),
    },
    teamAdd,
    teamRemove,
    teamOff,
    teamDelete,
    teamHandover: { kind: "custom", Component: TeamHandoverDialog },
    teamInUse: { kind: "custom", Component: TeamInUseDialog },
  },
});

/** As it is before anything is known of where the operator acts: the server decides. */
export const binding = bindingFor({});
