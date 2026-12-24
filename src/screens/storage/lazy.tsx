"use client";

import dynamic from "next/dynamic";

/**
 * Each view of the screen, loaded when it is drawn. The overview carries the
 * location form and the table, the migration page its poll and its dialogs,
 * and none of that belongs in the first load of the others.
 */
export const Overview = dynamic(() => import("./Overview").then((module) => module.Overview));
export const StartMigration = dynamic(() =>
  import("./StartMigration").then((module) => module.StartMigration),
);
export const MigrationPage = dynamic(() =>
  import("./MigrationPage").then((module) => module.MigrationPage),
);
