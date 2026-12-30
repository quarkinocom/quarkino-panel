"use client";
import { updateTaxonomy } from "@/lib/api/generated/quarkino-operations";

import { Translations } from "../translation/Translations";
import type { Taxonomy } from "./taxonomies";

/** What the taxonomy itself is called in each of the site's languages. */
export function NameTranslations({ record }: { record: Taxonomy }) {
  return (
    <Translations
      entity="taxonomy"
      record={record}
      edit={updateTaxonomy}
      dialog="translateTaxonomy"
    />
  );
}
