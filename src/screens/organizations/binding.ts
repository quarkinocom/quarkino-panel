import {
  getOrganization,
  listOrganizationInvitations,
  listOrganizationMembers,
  listOrganizations,
  listRoles,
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
  PageParams,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";
import { roleKeyName, roleName } from "@/screens/roles/system-roles";

import { DeleteOrganizationDialog } from "./DeleteOrganizationDialog";

type Listed = Row<"listOrganizations", "organizations">;
type Org = NonNullable<Answer<"getOrganization">["organization"]>;
type Member = Row<"listOrganizationMembers", "members">;
type Invitation = Row<"listOrganizationInvitations", "invitations">;
type StorefrontKey = Row<"listStorefrontKeys", "storefrontKeys">;
type Role = Row<"listRoles", "roles">;
type Created = Body<"createOrganization">;
type Changes = Body<"updateOrganization">;
type MemberChanges = Body<"updateOrganizationMember">;

type Standing = Pick<Org, "status" | "isRoot">;

/** The root organisation is never suspended, archived or deleted. */
const suspendable = (org: Standing) => !org.isRoot && org.status !== "SUSPENDED";
const archivable = (org: Standing) => !org.isRoot && org.status === "ACTIVE";
const deletable = (org: Standing) => !org.isRoot && org.status === "SUSPENDED";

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

/** Chosen, not left empty: a picker needs a value for it, and the server is sent `null`. */
const NO_ROLE = "NONE";
const roleId = (value: unknown) => (text(value) === NO_ROLE ? null : text(value) || null);

/** A role is its id to the server, and its name to a person. */
const roles = {
  operation: listRoles,
  choice: (role: Role, _page: PageParams, _about: unknown, { words }: Reading) => ({
    value: role.id,
    label: roleName(role, words),
  }),
};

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

const members: TableBlockBinding<Member> = {
  kind: "table",
  operation: listOrganizationMembers,
  rowId: (member) => member.userId,
  rowName: whoIs,
  empty: "no-members",
  columns: {
    who: { value: (member) => ({ title: whoIs(member), subtitle: member.email }) },
    role: { value: (member, reading) => roleOf(member.roleKey, reading) },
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
};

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

const detail: RecordBinding<Org> = {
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
    "overview.danger-zone": { kind: "callout", when: (org: Org) => !org.isRoot },
    "members.members": members,
    "invitations.invitations": invitations,
    "storefront-keys.keys": keys,
  },
};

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

/** The same details on an organisation that exists: its status, and a key that may change. */
const edit: FormBinding<Org> = {
  kind: "form",
  fields: {
    ...identity,
    key: { name: "key", rules: KEY, errors: ["organization.key_already_exists"] },
    status: { name: "status", values: STATUSES },
  },
  request: () => {
    throw new Error("The edit page never creates.");
  },
  edit: {
    source: {
      operation: getOrganization,
      pick: (answer: Answer<"getOrganization">) => answer.organization,
    },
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

const invite: FormDialogBinding<Org> = {
  kind: "form",
  fields: {
    email: { name: "email", rules: { maxLength: 254 } },
    role: { name: "roleId", values: { "no-role": NO_ROLE }, choices: roles },
  },
  request: ({ email, roleId: role }, _page, org) => ({
    params: { id: org.id },
    body: {
      email: text(email),
      ...(roleId(role) && { roleId: roleId(role) }),
    } satisfies Body<"createOrganizationInvitation">,
  }),
};

const memberRole: FormDialogBinding<Member> = {
  kind: "form",
  fields: { role: { name: "roleId", values: { "no-role": NO_ROLE }, choices: roles } },
  initial: (member) => ({ roleId: member.roleId ?? NO_ROLE }),
  request: ({ roleId: role }, _page, member) => ({
    params: { userId: member.userId },
    body: { roleId: roleId(role) } satisfies MemberChanges,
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

export const binding: PageBinding = {
  recordName: (org: Org) => org.name,
  views: { list, detail, form: create, edit },
  actions: {
    suspend: { when: suspendable },
    archive: { when: archivable },
    delete: { when: deletable },
    "delete-organisation": { when: suspendable },
    invite: { when: (org: Org) => org.status === "ACTIVE" },
    "new-invitation": { when: (org: Org) => org.status === "ACTIVE" },
    "member-suspend": { when: (member: Member) => member.status === "ACTIVE" },
    "member-reactivate": {
      when: (member: Member) => member.status === "SUSPENDED",
      request: (member: Member) => ({
        params: { userId: member.userId },
        body: { status: "ACTIVE" } satisfies MemberChanges,
      }),
    },
    "revoke-invitation": {
      when: (invitation: Invitation) =>
        invitation.status === "PENDING" || invitation.status === "EXPIRED",
    },
    revoke: { when: (key: StorefrontKey) => key.status === "ACTIVE" },
  },
  dialogs: {
    suspend: setStatus("SUSPENDED"),
    archive: setStatus("ARCHIVED"),
    deleteActive: setStatus("SUSPENDED"),
    delete: { kind: "custom", Component: DeleteOrganizationDialog },
    invite,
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
  },
};
