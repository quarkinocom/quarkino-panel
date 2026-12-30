"use client";

import dynamic from "next/dynamic";

import type { Kind } from "./translation";

/**
 * The dialogs another screen writes a record's words with, loaded when one is
 * opened: they bring the form and every field with them, and the list beneath
 * draws none.
 */
export const ClearTranslationDialog = dynamic(() =>
  import("./translate-dialogs").then((module) => module.ClearTranslationDialog),
);
export const translateDialog = (id: string, entity: Kind, clear?: string) =>
  dynamic(() =>
    import("./translate-dialogs").then((module) => module.translateDialog(id, entity, clear)),
  );
