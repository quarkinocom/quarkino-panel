"use client";
import { useTranslations } from "next-intl";

import { FactList, type Fact } from "@/components/ui/fact-list";
import { getSetting } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import type { Document } from "./documents";

const checkout: RecordSource<unknown> = {
  operation: getSetting,
  params: () => ({ key: "checkout_terms_document" }),
  pick: (answer: Answer<"getSetting">) => answer.setting.value ?? "",
};

/**
 * What the document is and who is asked for it. Which one a checkout agrees to
 * is a setting, so its row is only for whoever the server tells.
 */
export function DocumentFacts({ record }: { record: Document }) {
  const { offered, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const { record: atCheckout } = useRecord(offered(getSetting) ? checkout : undefined);
  const row = (id: string, value: Fact["value"]): Fact => ({
    id,
    label: t(`views.detail.tabs.versions.side.document.rows.${id}.label`),
    value,
    missingReason: tPages("not-set"),
  });
  const said = (on: boolean) => tPages(on ? "yes" : "no");
  return (
    <FactList
      layout="aligned"
      items={[
        row("key", <bdi className="font-mono">{record.key}</bdi>),
        row("title", record.title),
        row("asked-on-the-account-page", said(record.isRequired)),
        row("when-creating-an-account", said(record.requiredAtRegistration === true)),
        row(
          "in-force",
          record.currentVersion
            ? words("version", { n: record.currentVersion })
            : words("no-version"),
        ),
        ...(atCheckout === undefined
          ? []
          : [
              row(
                "at-checkout",
                words(atCheckout === record.key ? "checkout-this" : "checkout-other"),
              ),
            ]),
      ]}
    />
  );
}
