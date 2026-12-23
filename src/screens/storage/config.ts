/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  cancelStorageMigration,
  clearStorageMigrationSource,
  createStorageLocation,
  deleteStorageLocation,
  getStorageMigration,
  getStorageStatus,
  listStorageLocations,
  listStorageMigrations,
  setStorageFallbackLocation,
  setStorageMirrorLocation,
  setStoragePrivateLocation,
  startStorageMigration,
  testStorageLocation,
  updateStorageLocation,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "storage",
  nav: "system.storage",
  title: "title",
  operations: [
    cancelStorageMigration,
    clearStorageMigrationSource,
    createStorageLocation,
    deleteStorageLocation,
    getStorageMigration,
    getStorageStatus,
    listStorageLocations,
    listStorageMigrations,
    setStorageFallbackLocation,
    setStorageMirrorLocation,
    setStoragePrivateLocation,
    startStorageMigration,
    testStorageLocation,
    updateStorageLocation,
  ],
  views: {
    overview: {
      kind: "custom",
      title: "views.overview.title",
      subtitle: "views.overview.subtitle",
      path: "/system/storage",
      actions: [
        {
          id: "migrations",
          label: "views.overview.actions.migrations.label",
          icon: "history",
          operation: listStorageMigrations,
          to: "view:migrations",
        },
      ],
    },
    migrations: {
      kind: "list",
      title: "views.migrations.title",
      subtitle: "views.migrations.subtitle",
      path: "/system/storage/migrations",
      back: "overview",
      actions: [
        {
          id: "new-migration",
          label: "views.migrations.actions.new-migration.label",
          icon: "plus",
          primary: true,
          operation: startStorageMigration,
          to: "view:start",
        },
      ],
      columns: [
        {
          id: "route",
          label: "views.migrations.columns.route.label",
          kind: "text",
        },
        {
          id: "purpose",
          label: "views.migrations.columns.purpose.label",
          kind: "chip",
        },
        {
          id: "status",
          label: "views.migrations.columns.status.label",
          kind: "chip",
        },
        {
          id: "moved",
          label: "views.migrations.columns.moved.label",
          kind: "text",
        },
        {
          id: "asked",
          label: "views.migrations.columns.asked.label",
          kind: "date",
        },
      ],
      card: {
        title: "route",
        chips: ["status"],
        meta: ["asked"],
        end: "moved",
      },
      open: "view:migration",
      empty: {
        title: "views.migrations.empty.title",
        body: "views.migrations.empty.body",
        icon: "database",
        action: {
          id: "new-migration",
          label: "views.migrations.empty.action.label",
          icon: "plus",
          operation: startStorageMigration,
          to: "view:start",
        },
      },
    },
    start: {
      kind: "custom",
      title: "views.start.title",
      subtitle: "views.start.subtitle",
      path: "/system/storage/migrations/new",
      back: "migrations",
    },
    migration: {
      kind: "custom",
      title: "views.migration.title",
      path: "/system/storage/migrations/[id]",
      back: "migrations",
    },
  },
  dialogs: {},
};
