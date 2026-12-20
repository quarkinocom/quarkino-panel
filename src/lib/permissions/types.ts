/**
 * A permission catalogue, from two products that describe one differently.
 *
 * Quarkino answers `GET /admin/permissions` — summarised in its own spec as
 * *"The permission catalog, grouped for the panel's matrix"* — with **three**
 * levels: groups → resources → actions, each carrying a label, and a genuine
 * action axis.
 *
 * A backend may instead answer with a **flat** array of
 * `{ group, key, value, description }`: two levels, and **no action axis at
 * all**.
 *
 * So a rectangular roles × actions grid is not a shape every backend has. The
 * matrix takes rows and columns; where a product has no action axis, the grid
 * is one column wide and still correct. Assuming the rectangle is how this
 * would have worked on one product and been unbuildable on the other.
 */

export interface PermissionAction {
  /** Column key. The action itself — `read`, `manage`. */
  key: string;
  label: string;
  /** The capability string a role actually grants. What is sent back. */
  permission: string;
}

export interface PermissionRow {
  /** Row key, unique across the matrix. */
  key: string;
  /** The heading this row sits under, already translated by the server. */
  group: string;
  label: string;
  /** Hidden from an operator who is not a developer. */
  developerOnly?: boolean;
  actions: PermissionAction[];
}

export interface PermissionCatalog {
  rows: PermissionRow[];
  /** Every distinct action key, in first-seen order. The grid's columns. */
  columns: { key: string; label: string }[];
}

export interface Role {
  id: string;
  /** The role's own name, from the server. The base defines no taxonomy. */
  name: string;
  /**
   * What it grants. The **whole** set, because
   * `PUT /admin/roles/{id}/capabilities` replaces rather than patches.
   */
  capabilities: string[];
  /**
   * A role the product itself defines.
   *
   * Not editable. Rendering its row as live checkboxes the server will refuse
   * is the client/server RBAC confusion `security-review` names: the panel
   * would be showing a door it knows is locked as though it were open.
   */
  isSystem?: boolean;
  /** How many people a change to this role reaches. */
  userCount?: number;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

/** Columns are the union of every row's actions, in the order first seen. */
export function catalogColumns(rows: readonly PermissionRow[]): PermissionCatalog["columns"] {
  const columns: PermissionCatalog["columns"] = [];
  for (const row of rows) {
    for (const action of row.actions) {
      if (!columns.some((column) => column.key === action.key)) {
        columns.push({ key: action.key, label: action.label });
      }
    }
  }
  return columns;
}

/** Quarkino's three-level catalogue. */
export function readGroupedCatalog(body: unknown): PermissionCatalog {
  const root = asRecord(body);
  const groups = Array.isArray(root?.groups) ? root.groups : [];
  const rows: PermissionRow[] = [];

  for (const rawGroup of groups) {
    const group = asRecord(rawGroup);
    if (!group) continue;
    const groupLabel = asString(group.label) ?? asString(group.key) ?? "";
    const resources = Array.isArray(group.resources) ? group.resources : [];

    for (const rawResource of resources) {
      const resource = asRecord(rawResource);
      const key = asString(resource?.key);
      if (!resource || !key) continue;
      const actions = (Array.isArray(resource.actions) ? resource.actions : [])
        .map((rawAction) => {
          const action = asRecord(rawAction);
          const actionKey = asString(action?.key);
          const permission = asString(action?.permission);
          if (!action || !actionKey || !permission) return null;
          return { key: actionKey, label: asString(action.label) ?? actionKey, permission };
        })
        .filter((action): action is PermissionAction => !!action);

      if (actions.length === 0) continue;
      rows.push({
        key: `${groupLabel}:${key}`,
        group: groupLabel,
        label: asString(resource.label) ?? key,
        developerOnly: resource.developerOnly === true,
        actions,
      });
    }
  }

  return { rows, columns: catalogColumns(rows) };
}

/**
 * A flat list.
 *
 * Each entry is a permission with no action beside it, so each becomes a row
 * with **one** column. The grid is one wide, and that is the shape of the
 * product rather than a degraded rendering of Quarkino's.
 */
export function readFlatCatalog(body: unknown): PermissionCatalog {
  const root = asRecord(body);
  const list = Array.isArray(body) ? body : Array.isArray(root?.data) ? root.data : [];
  const rows: PermissionRow[] = [];

  for (const raw of list) {
    const entry = asRecord(raw);
    const permission = asString(entry?.value) ?? asString(entry?.key);
    if (!entry || !permission) continue;
    const group = asString(entry.group) ?? "";
    rows.push({
      key: `${group}:${permission}`,
      group,
      label: asString(entry.description) ?? asString(entry.key) ?? permission,
      actions: [{ key: "granted", label: asString(entry.key) ?? permission, permission }],
    });
  }

  return { rows, columns: catalogColumns(rows) };
}

/** Does this role hold that capability? */
export function grants(role: Role, permission: string): boolean {
  return role.capabilities.includes(permission);
}

/**
 * The role with a set of capabilities added or removed.
 *
 * Returns the **whole** capability list, because the endpoint replaces rather
 * than patches — a toggle that sent one capability would clear the other
 * twenty-two.
 */
export function withCapabilities(
  role: Role,
  permissions: readonly string[],
  granted: boolean,
): string[] {
  const next = new Set(role.capabilities);
  for (const permission of permissions) {
    if (granted) next.add(permission);
    else next.delete(permission);
  }
  // Sorted, so two clients that made the same change send the same body and a
  // diff of two roles is readable.
  return [...next].sort();
}

/** Every permission in one row, for the row's own toggle-all. */
export function rowPermissions(row: PermissionRow): string[] {
  return row.actions.map((action) => action.permission);
}

/** Every permission in one column, across the rows that have it. */
export function columnPermissions(rows: readonly PermissionRow[], columnKey: string): string[] {
  return rows.flatMap((row) =>
    row.actions.filter((action) => action.key === columnKey).map((action) => action.permission),
  );
}

/** All, some, or none — what a bulk checkbox has to distinguish. */
export type BulkState = "all" | "some" | "none";

export function bulkState(role: Role, permissions: readonly string[]): BulkState {
  if (permissions.length === 0) return "none";
  const held = permissions.filter((permission) => grants(role, permission)).length;
  if (held === 0) return "none";
  return held === permissions.length ? "all" : "some";
}
