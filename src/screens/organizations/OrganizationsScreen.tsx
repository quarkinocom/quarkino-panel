"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { SkeletonText } from "@/components/ui/skeleton";
import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";
import type { PageConfig } from "@/lib/pages/schema";

import { atRoot, isElsewhere, useActing, type Acting } from "./acting";
import { binding, bindingFor } from "./binding";
import { config } from "./config";

const SWITCH = "switch-to-this-organisation-to-see-its-teams";

/** The page as it is for where the operator acts: whose teams, and who changes a key. */
function configFor(acting: Acting, id: string | undefined): PageConfig {
  const { detail, edit } = config.views;
  if (detail?.kind !== "detail" || edit?.kind !== "form") return config;
  const elsewhere = isElsewhere(acting, id);
  const instance = atRoot(acting);
  return {
    ...config,
    views: {
      ...config.views,
      detail: {
        ...detail,
        tabs: detail.tabs.map((tab) =>
          tab.id === "teams"
            ? {
                ...tab,
                // Neither, until it is known whose teams the list would be.
                main: tab.main.filter(
                  (block) => !acting.pending && (block.id === SWITCH) === elsewhere,
                ),
              }
            : tab,
        ),
      },
      edit: {
        ...edit,
        // An organisation's own administrator reads both beside the form.
        side: instance ? undefined : edit.side,
        sections: edit.sections.flatMap((section) => {
          const fields = section.fields.filter(
            (field) => instance || (field.id !== "key" && field.id !== "status"),
          );
          return fields.length > 0 ? [{ ...section, fields }] : [];
        }),
      },
    },
  };
}

export function OrganizationsScreen({
  view,
  params,
}: {
  view: "list" | "detail" | "form" | "edit" | "team" | "teamForm" | "teamEdit";
  params?: PageParams;
}) {
  const t = useTranslations("screens.organizations");
  const acting = useActing();
  const id = params?.id;
  // Only these depend on it. A form that is being filled is never made over under it.
  const depends = view === "list" || view === "detail" || view === "edit";
  const page = React.useMemo(
    () =>
      depends
        ? { config: configFor(acting, id), binding: bindingFor(acting) }
        : { config, binding },
    [acting, depends, id],
  );
  if (view === "edit" && acting.pending) return <SkeletonText lines={8} />;
  return (
    <PageFromSpec
      config={page.config}
      binding={page.binding}
      t={t}
      view={view}
      editing={view === "edit" || view === "teamEdit"}
      params={params}
    />
  );
}
