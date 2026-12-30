import { getRole, listRoles, updateRole } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  FieldBindings,
  FormBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  RecordSource,
} from "@/lib/pages/binding";

import type { Capabilities, Role } from "./capabilities";
import { CapabilityEditor } from "./CapabilityEditor";
import { CompareRoles } from "./CompareRoles";
import { DeleteRoleDialog } from "./DeleteRoleDialog";
import { ExplainDialog } from "./ExplainDialog";
import { PermissionCatalogue } from "./PermissionCatalogue";
import { RoleCapabilities } from "./RoleCapabilities";
import { RoleHistory } from "./RoleHistory";
import { roleDescription, roleName } from "./system-roles";

const source: RecordSource<Role> = {
  operation: getRole,
  pick: (answer: Answer<"getRole">) => answer.role,
};

const kind = (role: Role, { words }: Reading): Chip =>
  role.isSystem
    ? { label: words("system"), tone: "neutral" }
    : { label: words("custom"), tone: "info" };

/** What a deploy puts back, or the server refuses, is not offered on a system role. */
const custom = (role: Role) => !role.isSystem;

const list: ListBinding<Role> = {
  kind: "list",
  operation: listRoles,
  rowId: ({ id }) => id,
  rowName: (role, { words }) => roleName(role, words),
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  figures: [
    {
      name: "system",
      words: "figure-system",
      filter: { key: "isSystem", value: "true" },
      tone: "neutral",
    },
    {
      name: "custom",
      words: "figure-custom",
      filter: { key: "isSystem", value: "false" },
      tone: "progress",
    },
  ],
  columns: {
    name: {
      value: (role, { words }) => ({ title: roleName(role, words), subtitle: role.key }),
      sort: "key",
    },
    level: { value: ({ level }) => level },
    kind: { value: (role, reading) => [kind(role, reading)] },
    caps: { value: ({ capabilities }) => capabilities.length },
    holders: { value: ({ userCount }) => userCount },
    desc: { value: (role, { words }) => roleDescription(role, words) },
  },
};

const detail: RecordBinding<Role> = {
  kind: "record",
  source,
  title: (role, { words }) => roleName(role, words),
  subtitle: ({ key, level, sortOrder }, { words }) =>
    words("about", { key, level, order: sortOrder }),
  chips: (role, reading) => [
    kind(role, reading),
    { label: reading.words("holders", { count: role.userCount }), tone: "info" },
  ],
  blocks: {
    "history.capability-changes": { kind: "custom", Component: RoleHistory },
    "capabilities.what-and-how-far": { kind: "custom", Component: RoleCapabilities },
    "capabilities.stats": {
      kind: "stats",
      items: {
        "direct-holders": { value: ({ userCount }: Role) => userCount },
        level: { value: ({ level }: Role) => level },
      },
    },
    "details.details": {
      kind: "fields",
      rows: {
        key: { value: ({ key }: Role) => key },
        name: { value: (role: Role, { words }) => roleName(role, words) },
        description: { value: (role: Role, { words }) => roleDescription(role, words) },
        level: { value: ({ level }: Role) => level },
        "display-order": { value: ({ sortOrder }: Role) => sortOrder },
        "system-role": { value: ({ isSystem }: Role) => isSystem },
      },
    },
  },
};

const fields = {
  name: { name: "name", rules: { minLength: 1, maxLength: 120 } },
  desc: { name: "description", rules: { maxLength: 500 } },
  level: { name: "level", rules: { min: 0, max: 1000 } },
  order: { name: "sortOrder", rules: { min: 0, max: 10000 } },
} satisfies FieldBindings;

/** What both forms hold. A number left empty is left to the server. */
const changes = ({ name, description, level, sortOrder }: FormValues) => ({
  name: String(name).trim(),
  description: (description as string) || null,
  ...(typeof level === "number" && { level }),
  ...(typeof sortOrder === "number" && { sortOrder }),
});

const form: FormBinding<Role> = {
  kind: "form",
  fields: {
    ...fields,
    key: {
      name: "key",
      rules: { maxLength: 64, pattern: "^[a-z][a-z0-9_]*$" },
      errors: ["role.key_already_exists"],
    },
  },
  request: (values, _page, from) => ({
    body: {
      ...changes(values),
      key: String(values.key).trim(),
      ...(from && { capabilities: from.capabilities as Capabilities }),
    } satisfies Body<"createRole">,
  }),
  // `?from=` is the role it is made from: its rank and what it may do come along.
  from: ({ from }) => (from ? { ...source, params: () => ({ id: from }) } : undefined),
  initialFrom: (from) =>
    from
      ? {
          description: from.description,
          level: from.level,
          sortOrder: from.sortOrder,
        }
      : {},
  // The next thing is what it may do.
  after: ({ role }: Answer<"createRole">, tools) => tools.go("grants", { id: role.id }),
};

/** The instance ranks its own roles: only what a system role is called can change. */
const ranked = ({ isSystem }: FormValues) => isSystem !== true;

const edit: FormBinding<Role> = {
  kind: "form",
  fields: {
    ...fields,
    level: { ...fields.level, when: ranked },
    order: { ...fields.order, when: ranked },
    key: { name: "key" },
  },
  edit: {
    source,
    operation: updateRole,
    name: ({ name }) => name,
    initial: (role) => ({ ...role }),
    request: (values, _page, { isSystem, version }) => {
      const { name, description, ...rank } = changes(values);
      return {
        body: {
          name,
          description,
          ...(isSystem ? {} : rank),
          version,
        } satisfies Body<"updateRole">,
      };
    },
  },
};

export const binding: PageBinding = {
  recordName: ({ name }: Role) => name,
  views: {
    list,
    detail,
    grants: { kind: "custom", Component: CapabilityEditor },
    form,
    edit,
    matrix: { kind: "custom", Component: CompareRoles },
    catalog: { kind: "custom", Component: PermissionCatalogue },
  },
  actions: {
    "change-capabilities": { when: custom },
    change: { when: custom },
    "name-and-level": { when: custom },
    "name-and-description": { when: ({ isSystem }: Role) => isSystem },
    "make-a-new-role-from-this-one": { query: ({ id }: Role) => ({ from: id }) },
    delete: { when: custom },
    "delete-role": { when: custom },
  },
  dialogs: {
    explain: { kind: "custom", Component: ExplainDialog },
    delete: { kind: "custom", Component: DeleteRoleDialog },
    reassign: { kind: "custom", Component: DeleteRoleDialog },
  },
};
