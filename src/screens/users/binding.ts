import {
  getRecordHistory,
  getUser,
  listRemarks,
  listRoles,
  listUserActivity,
  listUsers,
  listUserSessions,
  listOrders,
  updateUser,
} from "@/lib/api/generated/quarkino-operations";
import { localeNames, locales } from "@/i18n/config";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatDate, formatList, isoDayIn, metaLine } from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  ConfirmDialogBinding,
  FieldBindings,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  PageParams,
  Reading,
  RecordBinding,
  RecordSource,
  TableBlockBinding,
  TimelineBlockBinding,
} from "@/lib/pages/binding";
import { instantOf } from "@/lib/pages/instant";
import { roleName } from "@/screens/roles/system-roles";

import { savedViewsFor } from "../saved-views";

import { AddressBook } from "./AddressBook";
import { DeleteUserDialog } from "./DeleteUserDialog";
import { CustomerGroups } from "./CustomerGroups";
import { Identities } from "./Identities";
import { MakeAdminDialog } from "./MakeAdminDialog";
import { PrivacyRequests } from "./PrivacyRequests";
import { UserRoles } from "./UserRoles";
import {
  deviceName,
  nameOf,
  type Address,
  type HeldRole,
  type HeldRoles,
  type Identity,
  type User,
} from "./users";

type Row = Answer<"listUsers">["users"][number];
type Order = Answer<"listOrders">["orders"][number];

/** The states every store starts with; one of the owner's own is drawn by its key. */
const ORDER_STATES: Readonly<Record<string, Chip["tone"]>> = {
  draft: "neutral",
  pending_payment: "warning",
  paid: "info",
  handed_to_courier: "info",
  shipped: "info",
  out_for_delivery: "info",
  delivered: "success",
  cancelled: "danger",
  refunded: "neutral",
};
type Session = Answer<"listUserSessions">["sessions"][number];
type Activity = Answer<"listUserActivity">["items"][number];
type Change = Answer<"getRecordHistory">["changes"][number];
type Remark = Answer<"listRemarks">["remarks"][number];

const source: RecordSource<User> = {
  operation: getUser,
  pick: (answer: Answer<"getUser">) => answer.user,
};

const called = (user: Row | User, { words }: Reading) => nameOf(user) || words("no-name");

const status = ({ status }: Row | User, { words }: Reading): Chip =>
  status === "ACTIVE"
    ? { label: words("active"), tone: "success" }
    : { label: words("disabled"), tone: "danger" };

const verified = (user: Row | User, { words }: Reading): Chip[] => {
  if (!user.email) return [];
  return user.emailVerifiedAt
    ? [{ label: words("verified"), tone: "info" }]
    : [{ label: words("unverified"), tone: "warning" }];
};

const role = ({ role }: Row | User, { words }: Reading): Chip =>
  role === "ADMIN"
    ? { label: words("admin"), tone: "info" }
    : { label: words("customer"), tone: "neutral" };

const list: ListBinding<Row> = {
  kind: "list",
  operation: listUsers,
  savedViews: savedViewsFor("users", listUsers.list),
  rowId: ({ id }) => id,
  rowName: called,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  figures: [
    {
      name: "customers",
      words: "figure-customers",
      filter: { key: "role", value: "CUSTOMER" },
      tone: "neutral",
    },
    {
      name: "operators",
      words: "figure-operators",
      filter: { key: "role", value: "ADMIN" },
      tone: "progress",
    },
    {
      name: "disabled",
      words: "figure-disabled",
      filter: { key: "status", value: "DISABLED" },
      tone: "danger",
    },
  ],
  columns: {
    name: { value: called },
    email: { value: ({ email }) => email, sort: "email" },
    role: { value: role },
    status: {
      value: (user, reading) => [
        status(user, reading),
        ...(user.emailVerifiedAt ? [] : verified(user, reading)),
      ],
    },
    // A day, as the design has it: when somebody joined is not news.
    joined: {
      value: ({ createdAt }, { locale }) => formatDate(createdAt, { locale }),
      sort: "createdAt",
    },
    last: { value: ({ lastLoginAt }) => lastLoginAt, sort: "lastLoginAt" },
  },
  filters: {
    role: {
      key: "role",
      options: ({ words }) => [
        { value: "CUSTOMER", label: words("customer") },
        { value: "ADMIN", label: words("admin") },
      ],
    },
    status: {
      key: "status",
      options: ({ words }) => [
        { value: "ACTIVE", label: words("active") },
        { value: "DISABLED", label: words("disabled") },
      ],
    },
    joined: { key: "created", range: true },
  },
};

const sessions: TableBlockBinding<Session> = {
  kind: "table",
  operation: listUserSessions,
  rowId: ({ id }) => id,
  rowName: ({ userAgent }, reading) => deviceName(userAgent, reading),
  empty: "no-sessions",
  columns: {
    dev: {
      value: ({ kind, supportOperator, userAgent }, reading) => ({
        title: deviceName(userAgent, reading),
        subtitle:
          kind === "support"
            ? reading.words("support-visit", { name: supportOperator?.displayName ?? "" })
            : null,
      }),
    },
    ip: { value: ({ ipAddress }) => ipAddress },
    last: { value: ({ createdAt }) => createdAt, sort: "createdAt" },
  },
};

const activity: TimelineBlockBinding<Activity> = {
  kind: "timeline",
  operation: listUserActivity,
  rowId: ({ id }) => id,
  rowName: ({ label }) => label,
  empty: "no-activity",
  entry: ({ label, at, ipAddress, userAgent, performedBy }, reading) => ({
    title: label,
    detail: metaLine(
      [
        performedBy && reading.words("by", { name: performedBy.displayName }),
        userAgent && deviceName(userAgent, reading),
        ipAddress,
      ],
      reading,
    ),
    at,
  }),
};

const ofThisUser = ({ id = "" }: Readonly<Record<string, string>>) => ({
  targetType: "user",
  targetId: id,
});

const changeTitle = ({ operation, changes }: Change, { words, locale }: Reading) =>
  words(`change.${operation}`, {
    fields: formatList(
      changes.map(({ label }) => label),
      { locale },
    ),
  });

const history: TimelineBlockBinding<Change> = {
  kind: "timeline",
  operation: getRecordHistory,
  params: ofThisUser,
  rowId: ({ id }) => id,
  rowName: changeTitle,
  empty: "no-history",
  entry: (change, reading) => ({
    title: changeTitle(change, reading),
    detail: change.actor && reading.words("by", { name: change.actor.displayName }),
    at: change.occurredAt,
  }),
};

const remarks: TimelineBlockBinding<Remark> = {
  kind: "timeline",
  operation: listRemarks,
  params: ofThisUser,
  rowId: ({ id }) => id,
  rowName: ({ body }) => body,
  empty: "no-remarks",
  entry: ({ body, author, createdAt }) => ({
    title: body,
    detail: author?.displayName,
    at: createdAt,
  }),
};

/** Their latest orders, newest first: the orders list is where the rest are. */
const recentOrders: TableBlockBinding<Order> = {
  kind: "table",
  operation: listOrders,
  query: ({ id }) => ({
    filters: { ownerId: id ?? "" },
    sort: [{ field: "createdAt", dir: "desc" }],
  }),
  rowId: ({ id }) => id,
  rowName: ({ orderNumber }) => orderNumber,
  empty: "no-orders",
  columns: {
    n: { value: ({ orderNumber }) => orderNumber },
    d: { value: ({ createdAt }) => createdAt },
    t: { value: ({ totalCents, currency }, { money }) => money(totalCents, currency ?? "") },
    s: {
      value: ({ status }, { words }): Chip =>
        Object.hasOwn(ORDER_STATES, status)
          ? { label: words(`order-state.${status}`), tone: ORDER_STATES[status]! }
          : { label: status, tone: "neutral" },
    },
  },
};

const detail: RecordBinding<User> = {
  kind: "record",
  source,
  title: called,
  subtitle: ({ email, phone, createdAt }, { words, locale }) =>
    metaLine([email, phone, words("since", { date: formatDate(createdAt, { locale }) })], {
      locale,
    }),
  chips: (user, reading) => [
    status(user, reading),
    ...verified(user, reading),
    role(user, reading),
  ],
  blocks: {
    "overview.profile": {
      kind: "fields",
      rows: {
        "first-name": { value: ({ firstName }: User) => firstName },
        "last-name": { value: ({ lastName }: User) => lastName },
        email: { value: ({ email }: User) => email },
        phone: { value: ({ phone }: User) => phone },
        language: {
          value: (user: User, { locale }) =>
            new Intl.DisplayNames([locale], { type: "language" }).of(user.locale),
        },
        "newsletter-consent": { value: ({ marketingConsent }: User) => marketingConsent },
      },
    },
    "overview.recent-orders": recentOrders,
    "overview.roles": { kind: "custom", Component: UserRoles, framed: true },
    "overview.customer-groups": { kind: "custom", Component: CustomerGroups, framed: true },
    "overview.outside-identities": { kind: "custom", Component: Identities, framed: true },
    "overview.remarks": remarks,
    "sessions.where-this-account-is-signed-in": sessions,
    "activity.sign-ins-and-security-changes": activity,
    "addresses.address-book": { kind: "custom", Component: AddressBook, framed: true },
    "history.change-history": history,
  },
};

const fields = {
  first: { name: "firstName", rules: { maxLength: 100 } },
  last: { name: "lastName", rules: { maxLength: 100 } },
  phone: {
    name: "phone",
    rules: { pattern: "^\\+[1-9]\\d{6,14}$" },
    errors: ["account.phone_in_use"],
  },
  consent: { name: "marketingConsent" },
} satisfies FieldBindings;

const text = (value: unknown) => String(value ?? "").trim() || null;

/** The languages the panel speaks, which are the ones a person can be written to in. */
const languages = () => locales.map((locale) => ({ value: locale, label: localeNames[locale] }));

/** What both forms hold. */
const changes = ({ firstName, lastName, phone, marketingConsent }: FormValues) => ({
  firstName: text(firstName),
  lastName: text(lastName),
  phone: text(phone),
  marketingConsent: marketingConsent === true,
});

const form: FormBinding<User> = {
  kind: "form",
  fields: {
    ...fields,
    email: { name: "email", errors: ["account.email_in_use"] },
    locale: { name: "locale", options: languages },
    // The form asks whether to send the link; the server, whether it is needed.
    verify: { name: "verify", errors: ["emailVerified"] },
  },
  initial: { verify: true, marketingConsent: false },
  request: (values) => ({
    body: {
      ...changes(values),
      email: text(values.email),
      ...(text(values.locale) && { locale: text(values.locale)! }),
      ...(values.verify !== true && { emailVerified: true }),
    } satisfies Body<"createUser">,
  }),
  after: ({ user }: Answer<"createUser">, tools) => tools.go("detail", { id: user.id }),
};

const edit: FormBinding<User> = {
  kind: "form",
  fields: {
    ...fields,
    email: { name: "email" },
    locale: { name: "preferredLocale", options: languages },
  },
  edit: {
    source,
    operation: updateUser,
    name: nameOf,
    initial: ({ firstName, lastName, email, phone, marketingConsent, locale }) => ({
      firstName: firstName ?? "",
      lastName: lastName ?? "",
      email: email ?? "",
      phone: phone ?? "",
      marketingConsent,
      preferredLocale: locale ?? "",
    }),
    // The email is shown and never sent: the server refuses it here.
    // The language is sent only when it is changed, so a save leaves it where it was.
    request: (values, _page, user) => {
      const language = text(values.preferredLocale);
      return {
        body: {
          ...changes(values),
          ...(language && language !== user.locale && { preferredLocale: language }),
        } satisfies Body<"updateUser">,
      };
    },
  },
};

const onUser: ConfirmDialogBinding<User> = {
  kind: "confirm",
  request: ({ id }) => ({ params: { id } }),
};

const grant: FormDialogBinding<HeldRole> = {
  kind: "form",
  fields: { until: { name: "expiresAt" } },
  initial: ({ expiresAt }) => ({ expiresAt: expiresAt ? isoDayIn(expiresAt) : null }),
  request: ({ expiresAt }, _page, { id }) => ({
    params: { roleId: id },
    // The day named is the last one the role holds on.
    body: {
      expiresAt: expiresAt ? instantOf(String(expiresAt), "23:59") : null,
    } satisfies Body<"updateUserRoleGrant">,
  }),
};

const roles: FormDialogBinding<HeldRoles> = {
  kind: "form",
  fields: {
    roles: {
      name: "roleIds",
      choices: {
        operation: listRoles,
        choice: (
          role: Answer<"listRoles">["roles"][number],
          _page: PageParams,
          _about: unknown,
          { words }: Reading,
        ) => ({ value: role.id, label: roleName(role, words) }),
      },
    },
  },
  initial: (held) => ({ roleIds: held.roles.map(({ id }) => id) }),
  request: ({ roleIds }, _page, { userId }) => ({
    params: { id: userId },
    body: { roleIds: (roleIds ?? []) as string[] } satisfies Body<"replaceUserRoles">,
  }),
};

const email: FormDialogBinding<User> = {
  kind: "form",
  fields: {
    cur: { name: "current" },
    new: { name: "email", errors: ["account.email_in_use"] },
  },
  initial: (user) => ({ current: user.email ?? "", email: "" }),
  request: (values, _page, { id }) => ({
    params: { id },
    body: { email: text(values.email) } satisfies Body<"changeUserEmail">,
  }),
};

const unlink: ConfirmDialogBinding<Identity> = {
  kind: "confirm",
  request: ({ provider }) => ({ params: { provider } }),
  overtaken: ["identity.not_linked"],
};

const delAddress: ConfirmDialogBinding<Address> = {
  kind: "confirm",
  request: ({ id }) => ({ params: { addressId: id } }),
};

/** The whole of what the list shows, under the same words it was asked with. */
const exportList: ConfirmDialogBinding<undefined> = {
  kind: "confirm",
  request: (_none, _page, asked) => {
    const { role, status } = asked?.filters ?? {};
    return {
      query: {
        ...(asked?.search ? { q: asked.search } : {}),
        ...(role ? { role: String(role) } : {}),
        ...(status ? { status: String(status) } : {}),
        // The file holds the people the list shows, so it is asked with the same dates.
        ...(asked?.range?.from ? { createdFrom: asked.range.from } : {}),
        ...(asked?.range?.to ? { createdTo: asked.range.to } : {}),
      },
    };
  },
};

export const binding: PageBinding = {
  recordName: nameOf,
  views: { list, detail, form, edit, privacy: { kind: "custom", Component: PrivacyRequests } },
  actions: {
    // The orders list has no filter by customer; their address finds their orders.
    "all-in-orders": {
      href: ({ email }: User) => (email ? `/commerce/orders?q=${encodeURIComponent(email)}` : null),
    },
    "make-admin": { when: ({ role }: User) => role === "CUSTOMER" },
    deactivate: { when: ({ status }: User) => status === "ACTIVE" },
    "reactivate-disabled-accounts": {
      when: ({ status }: User) => status === "DISABLED",
      request: ({ id }: User) => ({ params: { id } }),
    },
    "end-this-session": { request: ({ id }: Session) => ({ params: { sessionId: id } }) },
  },
  dialogs: {
    export: exportList,
    grant,
    roles,
    email,
    unlink,
    delAddress,
    delete: { kind: "custom", Component: DeleteUserDialog },
    role: { kind: "custom", Component: MakeAdminDialog },
    deactivate: onUser,
    revokeAll: onUser,
  },
};
