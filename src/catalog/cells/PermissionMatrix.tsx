import * as React from "react";
import {
  buildLargePermissionCatalog,
  samplePermissionCatalog,
  sampleRoles,
} from "@/catalog/fixtures";
import { PermissionMatrix } from "@/components/ui/permission-matrix";
import { readGroupedCatalog } from "@/lib/permissions/types";
import type { Role } from "@/lib/permissions/types";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

function PermissionMatrixCell({ state }: RenderArgs) {
  const [roles, setRoles] = React.useState<Role[]>(() => sampleRoles as Role[]);

  const catalog = React.useMemo(() => {
    if (is(state, "empty")) return { rows: [], columns: [] };
    if (!is(state, "long")) return readGroupedCatalog(samplePermissionCatalog);
    // 240 rows, which is what an interaction budget has to be measured
    // against — a grid that only ever showed four rows never finds its cost.
    return readGroupedCatalog(buildLargePermissionCatalog());
  }, [state]);

  return (
    <PermissionMatrix
      catalog={catalog}
      roles={roles}
      // `read-only` is a fork with no write endpoint: the boxes render and the
      // grid does not pretend they can be changed.
      onChange={
        is(state, "read-only")
          ? undefined
          : (roleId, capabilities) =>
              setRoles((current) =>
                current.map((role) => (role.id === roleId ? { ...role, capabilities } : role)),
              )
      }
      className="w-full"
    />
  );
}

export const permissionMatrixCell: CatalogRenderer = (args) => <PermissionMatrixCell {...args} />;
