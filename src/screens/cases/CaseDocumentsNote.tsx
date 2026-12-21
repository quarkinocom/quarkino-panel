"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/**
 * The navigation offers a queue of documents across cases. The backend lists documents only
 * inside one case, so there is no queue to draw: this says where the review is done.
 */
export function CaseDocumentsNote() {
  const t = useTranslations("screens.caseDocuments");
  return (
    <EmptyState
      title={t("title")}
      level={1}
      description={t("body")}
      action={
        <Button asChild>
          <Link href="/engagement/cases">{t("action")}</Link>
        </Button>
      }
    />
  );
}
