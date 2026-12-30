"use client";
import { SkeletonText } from "@/components/ui/skeleton";
import { updateProfileField } from "@/lib/api/generated/quarkino-operations";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { Translations } from "../translation/Translations";
import { idOf, nameOf, thisField } from "./fields";

/** The question in the other languages of the site, saved apart from the form beside it. */
export function FieldTranslations() {
  const { params } = usePage();
  const { record } = useRecord(params.id ? thisField : undefined);
  if (!record) return <SkeletonText lines={2} />;
  return (
    <Translations
      entity="profileField"
      record={{ id: idOf(record), label: nameOf(record) }}
      edit={updateProfileField}
      dialog="translate"
    />
  );
}
