import { listStorageMigrations } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { ListBinding, PageBinding } from "@/lib/pages/binding";

import { MigrationPage, Overview, StartMigration } from "./lazy";
import { purposeChip, statusChip } from "./storage";

type Listed = Row<"listStorageMigrations", "items">;

/** Every migration and count, newest first, by the server's cursor. */
const migrations: ListBinding<Listed> = {
  kind: "list",
  operation: listStorageMigrations,
  rowId: ({ id }) => id,
  rowName: ({ source, target }, { words }) => words("route", { source, target }),
  rowParams: ({ id }) => ({ id }),
  columns: {
    asked: { value: ({ createdAt }) => createdAt },
    route: { value: ({ source, target }, { words }) => words("route", { source, target }) },
    purpose: { value: purposeChip },
    status: { value: statusChip },
    moved: {
      value: ({ dryRun, rowsMoved, rowsTotal }, { words }) =>
        dryRun
          ? words("rows-counted", { total: rowsTotal })
          : words("rows-moved-short", { moved: rowsMoved, total: rowsTotal }),
    },
  },
};

export const binding: PageBinding = {
  views: {
    overview: { kind: "custom", Component: Overview },
    migrations,
    start: { kind: "custom", Component: StartMigration },
    migration: { kind: "custom", Component: MigrationPage },
  },
};
