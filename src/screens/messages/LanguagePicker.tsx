"use client";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";

import { FormField } from "@/components/ui/form-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { listLocales } from "@/lib/api/generated/quarkino-operations";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { locales } from "@/i18n/config";

import { languageName } from "../entries/entries";
import { languages } from "../languages/languages";

/** The address's name for the language of the list. */
export const LANGUAGE_PARAM = "lang";

/** The list is always of one language: this one, until another is picked. */
export function LanguagePicker() {
  const { offered, params, reading } = usePage();
  const { words } = reading;
  const router = useRouter();
  const pathname = usePathname();
  // Not everybody who words the messages may read the languages: the panel's own do then.
  const { record } = useRecord(offered(listLocales) ? languages : undefined);
  const chosen = params.locale!;
  const known: readonly string[] = record?.locales.map(({ code }) => code) ?? [...locales];
  const codes = known.includes(chosen) ? known : [chosen, ...known];
  return (
    <FormField label={words("language")} description={words("language-help")} className="max-w-md">
      <Select
        value={chosen}
        onValueChange={(code) =>
          router.replace(`${pathname}?${LANGUAGE_PARAM}=${encodeURIComponent(code)}`, {
            scroll: false,
          })
        }
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {codes.map((code) => (
            <SelectItem key={code} value={code}>
              {languageName(code, reading)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
}
