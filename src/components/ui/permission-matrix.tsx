"use client";

import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { InlineRefresh } from "@/components/ui/inline-refresh";
import { TableScroll } from "@/components/ui/table";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import {
  bulkState,
  columnPermissions,
  grants,
  rowPermissions,
  withCapabilities,
  type PermissionCatalog,
  type PermissionRow,
  type Role,
} from "@/lib/permissions/types";

/**
 * Why a permission is allowed or denied, answered by the server.
 *
 * `GET /admin/permissions/explain` — *"Why is this permission allowed or
 * denied for this account?"*. Inheritance, role levels and organisation scope
 * are not things the panel can derive from a grid of checkboxes without
 * reimplementing the authorisation model in the browser, which is exactly what
 * `security-review` says not to do. So this is a seam: a fork that has the
 * endpoint wires it, and a fork that does not gets the cheap honest effect
 * instead — how many people the role reaches.
 */
export type ExplainPermission = (input: {
  roleId: string;
  permission: string;
  signal: AbortSignal;
}) => Promise<string>;

export interface PermissionMatrixProps extends Omit<
  React.ComponentPropsWithoutRef<"div">,
  "onChange"
> {
  catalog: PermissionCatalog;
  roles: readonly Role[];
  /** Receives the role's **whole** capability list — the endpoint replaces. */
  onChange?: (roleId: string, capabilities: string[]) => void;
  explain?: ExplainPermission;
  /** Hidden unless the operator is one. Developer rows are noise to everyone else. */
  showDeveloperRows?: boolean;
}

/**
 * Roles against capabilities.
 *
 * **No role taxonomy lives here.** `super-admin-experience` is explicit that
 * the base cannot know a product's roles, so roles arrive as data and this
 * component knows only that they hold capability strings.
 *
 * The grid is rows × actions, and it does not assume the rectangle: Quarkino
 * describes three levels with a real action axis. Where a product has no
 * action axis the grid is one column wide, which is that product's shape
 * rather than a degraded rendering of another's.
 *
 * A cell shows what a change *does*, not only that it is checked. Where the
 * server can explain, it explains; where it cannot, the header says how many
 * people the role reaches — which is the honest floor and still more than a
 * bare grid of boxes.
 */
export function PermissionMatrix({
  catalog,
  roles,
  onChange,
  explain,
  showDeveloperRows = false,
  className,
  ...props
}: PermissionMatrixProps) {
  const t = useTranslations("permissions");
  const locale = useLocale();

  const rows = React.useMemo(
    () => catalog.rows.filter((row) => showDeveloperRows || !row.developerOnly),
    [catalog.rows, showDeveloperRows],
  );

  const groups = React.useMemo(() => {
    const seen: { group: string; rows: PermissionRow[] }[] = [];
    for (const row of rows) {
      const existing = seen.find((entry) => entry.group === row.group);
      if (existing) existing.rows.push(row);
      else seen.push({ group: row.group, rows: [row] });
    }
    return seen;
  }, [rows]);

  const [explanation, setExplanation] = React.useState<{ key: string; text: string } | null>(null);
  const [explaining, setExplaining] = React.useState<string | null>(null);

  const set = (role: Role, permissions: string[], granted: boolean) => {
    if (role.isSystem || !onChange) return;
    onChange(role.id, withCapabilities(role, permissions, granted));
  };

  const ask = React.useCallback(
    (role: Role, permission: string) => {
      if (!explain) return;
      const key = `${role.id}:${permission}`;
      setExplaining(key);
      const controller = new AbortController();
      explain({ roleId: role.id, permission, signal: controller.signal })
        .then((text) => setExplanation({ key, text }))
        // A failed explanation is one missing sentence, not a broken grid.
        .catch(() => setExplanation(null))
        .finally(() => setExplaining(null));
    },
    [explain],
  );

  return (
    <div {...props} className={cn("flex flex-col gap-3", className)}>
      <TableScroll label={t("caption")}>
        <table className="w-full border-collapse">
          <caption className="sr-only">{t("caption")}</caption>
          <thead>
            <tr>
              <th scope="col" className="text-theme-xs text-foreground-subtle p-2 text-start">
                {t("capability")}
              </th>
              {roles.map((role) => (
                <th key={role.id} scope="col" className="p-2 text-center align-bottom">
                  <span dir="auto" className="text-theme-sm text-foreground block font-medium">
                    {role.name}
                  </span>
                  {role.userCount !== undefined && (
                    // The effect a change has, in the form every backend can
                    // supply: how many people it reaches.
                    <span className="text-theme-xs text-foreground-subtle block">
                      {t("people", { count: role.userCount })}
                    </span>
                  )}
                  {role.isSystem && (
                    <span className="text-theme-xs text-foreground-subtle block">
                      {t("system-role")}
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>

          {groups.map((group) => (
            <tbody key={group.group}>
              <tr>
                <th
                  scope="colgroup"
                  colSpan={roles.length + 1}
                  className="text-theme-xs text-foreground-subtle bg-surface-raised p-2 text-start font-semibold"
                >
                  <span dir="auto">{group.group}</span>
                </th>
              </tr>
              {group.rows.map((row) => (
                <tr key={row.key} className="border-border border-b">
                  <th
                    scope="row"
                    className="text-theme-sm text-foreground-muted p-2 text-start font-normal"
                  >
                    <span dir="auto">{row.label}</span>
                    {row.developerOnly && (
                      <span className="text-theme-xs text-foreground-subtle ms-2">
                        {t("developer-only")}
                      </span>
                    )}
                  </th>
                  {roles.map((role) => (
                    <td key={role.id} className="p-2 text-center">
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {row.actions.map((action) => {
                          const held = grants(role, action.permission);
                          const key = `${role.id}:${action.permission}`;
                          return (
                            <label
                              key={action.key}
                              className="flex min-h-11 items-center gap-1"
                              onPointerEnter={() => held && ask(role, action.permission)}
                            >
                              <Checkbox
                                checked={held}
                                // A system role is not editable, and showing a
                                // door the server keeps locked as though it
                                // were open is the client/server RBAC
                                // confusion this component must not create.
                                disabled={role.isSystem || !onChange}
                                onCheckedChange={(next) =>
                                  set(role, [action.permission], next === true)
                                }
                              />
                              {/* The action names the column *and* the cell:
                                  a checkbox whose only label is a column
                                  header is announced as "checkbox" by every
                                  screen reader that reads cell by cell. */}
                              <span className="text-theme-xs text-foreground-subtle">
                                {action.label}
                              </span>
                              <span className="sr-only">
                                {row.label} — {role.name}
                              </span>
                              {explaining === key && (
                                <InlineRefresh refreshing>
                                  <span className="sr-only">{t("explaining")}</span>
                                </InlineRefresh>
                              )}
                            </label>
                          );
                        })}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
              {/* Bulk per group, which is the row-wise toggle an operator
                  actually reaches for — nobody grants "read" across forty
                  unrelated resources one box at a time. */}
              <tr>
                <td className="p-2">
                  <span className="text-theme-xs text-foreground-subtle">{t("all-in-group")}</span>
                </td>
                {roles.map((role) => (
                  <td key={role.id} className="p-2 text-center">
                    <BulkToggle
                      permissions={group.rows.flatMap(rowPermissions)}
                      role={role}
                      disabled={role.isSystem || !onChange}
                      onToggle={(granted) => set(role, group.rows.flatMap(rowPermissions), granted)}
                      label={t("all-in-group-for", { group: group.group, role: role.name })}
                    />
                  </td>
                ))}
              </tr>
            </tbody>
          ))}

          {/* Column-wise: one action across every row. */}
          {catalog.columns.length > 1 && (
            <tfoot>
              {catalog.columns.map((column) => (
                <tr key={column.key}>
                  <td className="text-theme-xs text-foreground-subtle p-2">
                    {t("all-of-action", { action: column.label })}
                  </td>
                  {roles.map((role) => (
                    <td key={role.id} className="p-2 text-center">
                      <BulkToggle
                        permissions={columnPermissions(rows, column.key)}
                        role={role}
                        disabled={role.isSystem || !onChange}
                        onToggle={(granted) =>
                          set(role, columnPermissions(rows, column.key), granted)
                        }
                        label={t("all-of-action-for", { action: column.label, role: role.name })}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tfoot>
          )}
        </table>
      </TableScroll>

      {explanation && (
        <p
          className="border-border-strong bg-surface-raised text-theme-sm text-foreground-muted rounded-panel border p-3"
          aria-live="polite"
        >
          {explanation.text}
        </p>
      )}

      <p className="text-theme-xs text-foreground-subtle">
        {/* The sentence this whole component is downstream of. */}
        {t("client-rbac-note")}
      </p>
      <span className="sr-only">{formatNumber(roles.length, { locale })}</span>
    </div>
  );
}

/** All, some or none — and `some` is a third state, not an unchecked box. */
function BulkToggle({
  role,
  permissions,
  disabled,
  onToggle,
  label,
}: {
  role: Role;
  permissions: string[];
  disabled?: boolean;
  onToggle: (granted: boolean) => void;
  label: string;
}) {
  const state = bulkState(role, permissions);
  return (
    <Checkbox
      aria-label={label}
      checked={state === "all" ? true : state === "some" ? "indeterminate" : false}
      disabled={disabled}
      onCheckedChange={() => onToggle(state !== "all")}
    />
  );
}
