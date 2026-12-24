"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { listCases } from "@/lib/api/generated/quarkino-operations";
import { useSession } from "@/lib/api/react/SessionProvider";

/**
 * The navigation offers a queue of documents across cases. The backend lists documents only
 * inside one case, so there is no queue to draw: this says where the review is done.
 */
export function CaseDocumentsNote() {
  const t = useTranslations("screens.caseDocuments");
  // No door to a queue this role would be refused.
  const open = useSession().offers(listCases) !== "no";
  return (
    <EmptyState
      title={t("title")}
      level={1}
      description={t("body")}
      action={
        open ? (
          <Button asChild>
            <Link href="/engagement/cases">{t("action")}</Link>
          </Button>
        ) : null
      }
    />
  );
}
