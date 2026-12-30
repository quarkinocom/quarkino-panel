"use client";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import type { ListQuery } from "@/lib/api/list-query";
import { Note } from "@/lib/pages/PageDialogs";

/** Above a list somebody's page opened: it is that person's rows alone, until it is let go. */
export function OnePerson({
  query,
  onQueryChange,
}: {
  query: ListQuery;
  onQueryChange: (next: ListQuery) => void;
}) {
  const t = useTranslations("pages.one-person");
  const { ownerId, ...filters } = query.filters ?? {};
  if (!ownerId) return null;
  return (
    <Note tone="info">
      <span className="flex flex-wrap items-center justify-between gap-2">
        {t("only")}
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onQueryChange({ ...query, page: 1, filters })}
        >
          {t("everyone")}
        </Button>
      </span>
    </Note>
  );
}
