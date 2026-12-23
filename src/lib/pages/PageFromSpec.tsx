"use client";
import * as React from "react";

import type { PageBinding, PageParams } from "./binding";
import { PageDialogs } from "./PageDialogs";
import { PageProvider, type PageText } from "./PageProvider";
import { CustomView, FormView, ListView, RecordView } from "./views";
import type { PageConfig } from "./schema";

const NO_PARAMS: PageParams = {};

export interface PageFromSpecProps {
  config: PageConfig;
  binding: PageBinding;
  /** `useTranslations("screens.<id>")`, called where the scanner can see the name. */
  t: PageText;
  /** Which of the config's views this address is. */
  view: string;
  /** The form's second page: the same fields, on an existing record. */
  editing?: boolean;
  /** The address's `[params]`. */
  params?: PageParams;
}

/**
 * One view of a screen, drawn from its config and its binding.
 *
 * Whatever the design has that this does not draw — a view, a block, a dialog —
 * is a component in the binding, and `usePage()` gives it the same words, reads
 * and writes the rest of the page has.
 */
export function PageFromSpec({
  config,
  binding,
  t,
  view: id,
  editing = false,
  params = NO_PARAMS,
}: PageFromSpecProps) {
  const view = config.views[id];
  const own = binding.views[id];
  if (!view || !own) throw new Error(`The page "${config.id}" has no view "${id}".`);

  const body = () => {
    if (own.kind === "custom") {
      return (
        <CustomView view={view} subtitle={own.Subtitle && <own.Subtitle />}>
          <own.Component />
        </CustomView>
      );
    }
    if (view.kind === "list" && own.kind === "list") return <ListView view={view} binding={own} />;
    if (view.kind === "form" && own.kind === "form") {
      return <FormView view={view} binding={own} editing={editing} />;
    }
    if ((view.kind === "detail" || view.kind === "blocks") && own.kind === "record") {
      return <RecordView view={view} binding={own} />;
    }
    throw new Error(`"${config.id}" binds its ${view.kind} "${id}" as a ${own.kind}.`);
  };

  return (
    <PageProvider config={config} binding={binding} t={t} params={params}>
      {body()}
      <PageDialogs />
    </PageProvider>
  );
}
