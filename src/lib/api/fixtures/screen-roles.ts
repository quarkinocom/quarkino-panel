import {
  createRole,
  deleteRole,
  explainPermission,
  getRole,
  listGrantableCapabilities,
  listPermissions,
  listRoles,
  setRoleCapabilities,
  updateRole,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Role = Answer<"getRole">["role"];
type Grantable = Answer<"listGrantableCapabilities">["capabilities"][number];

const role = (
  key: string,
  name: string,
  level: number,
  userCount: number,
  capabilities: string[],
  more: Partial<Role> = {},
): Role => ({
  id: `role_${key}`,
  key,
  name,
  label: more.name ?? name,
  labelKey: more.isSystem === false ? null : `role.${key}.name`,
  localizedDescription: more.description ?? null,
  level,
  userCount,
  capabilities,
  description: null,
  isSystem: true,
  sortOrder: 100 - level,
  version: "2026-12-01T09:00:00.000Z",
  ...more,
});

const NAMES: Readonly<Record<string, string>> = {
  "content:manage": "Manage content",
  "history:search": "Search history",
  "instance:manage": "Manage the instance",
  "inventory_cost:manage": "Cost prices",
  "media:manage": "Manage media",
  "menus:manage": "Menus",
  "orders:manage": "Orders",
  "users:manage": "Users and roles",
};

const vocabulary: Grantable[] = [
  ["content:manage", "kernel", ["developer", "super_admin", "editor"]],
  ["history:search", "kernel", []],
  ["instance:manage", "kernel", ["developer"], true],
  ["inventory_cost:manage", "commerce", ["developer", "super_admin"]],
  ["media:manage", "kernel", ["developer", "super_admin", "editor"]],
  ["menus:manage", "kernel", ["developer", "super_admin"]],
  ["orders:manage", "commerce", ["developer", "super_admin", "support"]],
  ["users:manage", "kernel", ["developer", "super_admin"]],
].map(([key, owner, grantedTo, developerOnly = false]) => ({
  key: key as string,
  label: NAMES[key as string] ?? (key as string),
  labelKey: null,
  owner: owner as string,
  grantedTo: grantedTo as string[],
  developerOnly: developerOnly as boolean,
}));

const everything = vocabulary.map(({ key }) => key);

const seed = (): Role[] => [
  role("developer", "Developer", 100, 1, everything),
  role(
    "super_admin",
    "Super admin",
    80,
    2,
    everything.filter((key) => key !== "instance:manage" && key !== "history:search"),
  ),
  role("support", "Support", 40, 5, ["orders:manage"]),
  role("content_editor", "Content editor", 30, 4, ["content:manage@own", "menus:manage"], {
    description: "Blog entries and media",
    isSystem: false,
  }),
  role("stock_trainee", "Stock trainee", 10, 0, [], {
    description: "Stock counts, no cost prices",
    isSystem: false,
  }),
  role("night_shift", "Night shift", 10, 0, [], { isSystem: false }),
];

const permissions: Answer<"listPermissions"> = {
  groups: [
    {
      key: "people",
      label: "People",
      resources: [
        {
          key: "users",
          label: "Users",
          developerOnly: false,
          actions: [
            { key: "list", label: "List", permission: "users.list" },
            { key: "export", label: "Export", permission: "users.export" },
          ],
        },
        {
          key: "roles",
          label: "Roles",
          developerOnly: false,
          actions: [{ key: "permit", label: "Permit", permission: "roles.permit" }],
        },
      ],
    },
    {
      key: "system",
      label: "System",
      resources: [
        {
          key: "devtools",
          label: "Developer tools",
          developerOnly: true,
          actions: [{ key: "view", label: "View", permission: "devtools.view" }],
        },
      ],
    },
  ],
};

/** Open invitations, which hold a role and are in no count but the refusal's. */
const invited: Readonly<Record<string, number>> = { night_shift: 2 };

export function roleAnswers(): FixtureAnswer[] {
  let roles = seed();
  const find = (id: string | undefined) => roles.find((one) => one.id === id);
  const missing = () => refuse(404, "NOT_FOUND", "role.not_found", "There is no such role.");
  const keep = (next: Role) => {
    roles = roles.map((one) => (one.id === next.id ? next : one));
    return ok({ role: next });
  };

  return [
    [listGrantableCapabilities, () => ok({ capabilities: vocabulary })],
    [listPermissions, () => ok(permissions)],
    [
      explainPermission,
      ({ query }) => {
        const allowed = query.permission === "roles.view";
        const answer: Answer<"explainPermission"> = {
          permission: query.permission ?? "",
          subject: {
            id: query.userId ?? "u1",
            displayName: query.userId ? "Sara Mohammadi" : "Sample Operator",
            avatarUrl: null,
            deleted: false,
          },
          organization: { key: query.organization ?? "main", name: "Main", isRoot: true },
          declared: true,
          allowed,
          reason: allowed ? "granted" : "no_grant_covers",
          reasonLabel: allowed ? "A role grants it." : "No role they hold covers it.",
          coveredBy: allowed ? "users:manage" : null,
          missingCapabilities: allowed ? [] : ["content:manage"],
          roles: [
            {
              key: "super_admin",
              name: "Super admin",
              label: "Super admin",
              labelKey: "role.super_admin.name",
              level: 80,
              coversVia: allowed ? "users:manage" : null,
            },
          ],
        };
        return ok(answer);
      },
    ],
    [listRoles, (request) => paged("roles", roles, request)],
    [
      getRole,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ role: found }) : missing();
      },
    ],
    [
      createRole,
      ({ body }) => {
        if (roles.some((one) => one.key === body.key)) {
          return refuse(409, "CONFLICT", "role.key_taken", "A role with this key already exists.");
        }
        const made = role(String(body.key), String(body.name), 0, 0, [], {
          isSystem: false,
          sortOrder: 0,
          ...(body as Partial<Role>),
        });
        roles = [...roles, made];
        return ok({ role: made }, 201);
      },
    ],
    [
      updateRole,
      ({ params, body }) => {
        const found = find(params.id);
        return found ? keep({ ...found, ...(body as Partial<Role>) }) : missing();
      },
    ],
    [
      setRoleCapabilities,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const capabilities = body.capabilities as string[];
        if (capabilities.some((one) => one.startsWith("instance:manage"))) {
          return refuse(
            403,
            "FORBIDDEN",
            "role.cannot_grant_capability_you_lack",
            "You cannot grant a capability you do not hold.",
          );
        }
        return keep({ ...found, capabilities });
      },
    ],
    [
      deleteRole,
      ({ params, query }) => {
        const found = find(params.id);
        if (!found) return missing();
        const holders = found.userCount + (invited[found.key] ?? 0);
        if (holders > 0 && !query.reassignTo) {
          return refuse(409, "CONFLICT", "role.still_assigned", "People still hold this role.", {
            count: holders,
          });
        }
        roles = roles
          .filter((one) => one.id !== found.id)
          .map((one) =>
            one.id === query.reassignTo
              ? { ...one, userCount: one.userCount + found.userCount }
              : one,
          );
        return ok(null, 204);
      },
    ],
  ];
}
