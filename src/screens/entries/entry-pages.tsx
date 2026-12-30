"use client";
import * as React from "react";

import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { SkeletonText } from "@/components/ui/skeleton";
import { defaultLocale, locales } from "@/i18n/config";
import { isAppError } from "@/lib/api/app-error";
import { createEntry, listRoles, updateEntry } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import { ReadFailure } from "@/lib/pages/blocks";
import type { ChoiceSource } from "@/lib/pages/binding";
import { useChoices } from "@/lib/pages/choices";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { AssistActions } from "./assist";
import { ContentForm } from "./lazy";
import { languageName, thisEntry, typeNames, type Entry } from "./entries";
import { around, basics, entryBody, entryChanges, heldAround, REFUSALS } from "./entry-form";
import { useTypeFields } from "./useKnown";

const roleNames: ChoiceSource = {
  operation: listRoles,
  choice: ({ id, name }: Row<"listRoles", "roles">) => ({ value: id, label: name }),
};

/** The roles an entry may be limited to, or `undefined` where they may not be read. */
function useRoles() {
  const { offered } = usePage();
  const may = offered(listRoles);
  const { byId } = useChoices(may ? [{ id: "roles", choices: roleNames }] : []);
  return may ? (byId.roles ?? []) : undefined;
}

function useWords(view: "form" | "edit") {
  const { config, t } = usePage();
  const drawn = config.views[view]!;
  const submit = drawn.kind === "custom" ? drawn.submit : undefined;
  return {
    submitLabel: submit ? t(submit.label) : t(drawn.title),
    successMessage: submit ? t(submit.toast ?? submit.label) : t(drawn.title),
  };
}

/** The type and the language first: they say what else there is to fill in. */
export function NewEntry() {
  const { offered, perform, reading, tools } = usePage();
  const { words } = reading;
  const [typeId, setTypeId] = React.useState("");
  const [locale, setLocale] = React.useState<string>(defaultLocale);
  // The server's word about the language, which stands outside the form.
  const [refusedLocale, setRefusedLocale] = React.useState<string>();
  const { byId, failed } = useChoices([{ id: "types", choices: typeNames }]);
  const { fields, error, refetch } = useTypeFields(typeId || undefined);
  const roles = useRoles();
  const labels = useWords("form");

  if (!offered(createEntry)) return <ErrorState kind="forbidden" />;
  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <FormField
            label={words("type")}
            required
            error={failed ? words("types-failed") : undefined}
          >
            <NativeSelect value={typeId} onChange={(event) => setTypeId(event.target.value)}>
              <option value="" disabled />
              {(byId.types ?? []).map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label={words("language")} required error={refusedLocale}>
            <NativeSelect
              value={locale}
              onChange={(event) => {
                setLocale(event.target.value);
                setRefusedLocale(undefined);
              }}
            >
              {locales.map((one) => (
                <option key={one} value={one}>
                  {languageName(one, reading)}
                </option>
              ))}
            </NativeSelect>
          </FormField>
        </CardContent>
      </Card>
      {typeId === "" ? (
        <EmptyState title={words("choose-type")} action={null} />
      ) : fields ? (
        <ContentForm
          key={typeId}
          fields={fields}
          legend={words("type-fields")}
          before={basics(reading)}
          after={around(reading, roles)}
          values={heldAround()}
          refusals={REFUSALS}
          {...labels}
          saveBar={{ onCancel: () => tools.go("list") }}
          onSubmit={async (values, data) => {
            let answer: Answer<"createEntry">;
            try {
              answer = (await perform(createEntry, {
                body: entryBody(values, data, { typeId, locale }),
              })) as Answer<"createEntry">;
            } catch (error) {
              if (isAppError(error)) setRefusedLocale(error.fields?.locale);
              throw error;
            }
            tools.go("detail", { id: answer.entry!.id! });
          }}
        />
      ) : error ? (
        <ReadFailure error={error} onRetry={refetch} />
      ) : (
        <SkeletonText lines={6} />
      )}
    </div>
  );
}

/** The form over one reading of the entry: what it opened on is what it compares with. */
function Editing({
  entry,
  onReload,
  onStale,
}: {
  entry: Entry;
  onReload: () => void;
  onStale: () => void;
}) {
  const { perform, reading, tools } = usePage();
  const { words } = reading;
  const [opened] = React.useState(entry);
  const [conflict, setConflict] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);
  const { fields, error, refetch } = useTypeFields(opened.contentTypeId);
  const roles = useRoles();
  const labels = useWords("edit");
  const id = opened.id!;

  // Changed from elsewhere, by an accepted suggestion say, with nothing typed here
  // to lose: the form opens again on what it is now.
  const stale = !dirty && entry.version !== opened.version;
  React.useEffect(() => {
    if (stale) onStale();
  }, [stale, onStale]);

  if (!fields) {
    return error ? <ReadFailure error={error} onRetry={refetch} /> : <SkeletonText lines={6} />;
  }

  const save = async (values: FormValues, data: Record<string, unknown> | undefined) => {
    const body = entryChanges(values, data, opened);
    if (Object.keys(body).length > 0) {
      try {
        await perform(updateEntry, {
          params: { id },
          body: { ...body, version: opened.version },
        });
      } catch (error) {
        if (isAppError(error) && error.changedSinceRead) setConflict(true);
        throw error;
      }
    }
    tools.go("detail", { id });
  };

  return (
    <div className="flex flex-col gap-5">
      <AssistActions entry={opened} fields={fields} held={dirty} />
      <ContentForm
        fields={fields}
        data={opened.data}
        legend={words("type-fields")}
        before={basics(reading)}
        after={around(reading, roles)}
        values={heldAround(opened)}
        refusals={REFUSALS}
        {...labels}
        saveBar={{
          onCancel: () => tools.go("detail", { id }),
          conflict: conflict ? { onReload } : undefined,
        }}
        onTyped={(values, data) =>
          setDirty(Object.keys(entryChanges(values, data, opened)).length > 0)
        }
        onSubmit={save}
      />
    </div>
  );
}

export function EditEntry() {
  const { offered } = usePage();
  const { record, data, error, refetch } = useRecord(thisEntry);
  const [round, setRound] = React.useState(0);
  const again = React.useCallback(() => setRound((now) => now + 1), []);

  if (!offered(updateEntry)) return <ErrorState kind="forbidden" />;
  if (record) {
    return (
      <Editing
        key={round}
        entry={record}
        onReload={() => void refetch().then(again)}
        onStale={again}
      />
    );
  }
  if (error) return <ReadFailure error={error} onRetry={() => void refetch()} />;
  return data === undefined ? <SkeletonText lines={6} /> : <ErrorState kind="not-found" />;
}
