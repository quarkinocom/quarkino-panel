"use client";
import * as React from "react";

import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { SkeletonText } from "@/components/ui/skeleton";
import { defaultLocale, locales } from "@/i18n/config";
import {
  createEntry,
  getEntry,
  listRoles,
  updateEntry,
} from "@/lib/api/generated/quarkino-operations";
import { useApi } from "@/lib/api/react/hooks";
import type { Answer, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import { ReadFailure } from "@/lib/pages/blocks";
import type { ChoiceSource } from "@/lib/pages/binding";
import { useChoices } from "@/lib/pages/choices";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import { ContentForm } from "./ContentForm";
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
          <FormField label={words("language")} required>
            <NativeSelect value={locale} onChange={(event) => setLocale(event.target.value)}>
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
            const answer = (await perform(createEntry, {
              body: entryBody(values, data, { typeId, locale }),
            })) as Answer<"createEntry">;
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
function Editing({ entry, onReload }: { entry: Entry; onReload: () => void }) {
  const { perform, reading, tools } = usePage();
  const { words } = reading;
  const api = useApi();
  const [opened] = React.useState(entry);
  const [conflict, setConflict] = React.useState(false);
  const { fields, error, refetch } = useTypeFields(opened.contentTypeId);
  const roles = useRoles();
  const labels = useWords("edit");
  const id = opened.id!;

  if (!fields) {
    return error ? <ReadFailure error={error} onRetry={refetch} /> : <SkeletonText lines={6} />;
  }

  const save = async (values: FormValues, data: Record<string, unknown> | undefined) => {
    const body = entryChanges(values, data, opened);
    if (Object.keys(body).length > 0) {
      // The write carries no version and the later one wins without a word, so
      // whether somebody was faster is asked here.
      const { entry: now } = await api.request<Answer<"getEntry">>({
        method: "GET",
        path: fillPath(getEntry.path, { id }),
      });
      if (now?.updatedAt !== opened.updatedAt) {
        setConflict(true);
        throw new Error("Somebody else saved this entry first.");
      }
      await perform(updateEntry, { params: { id }, body });
    }
    tools.go("detail", { id });
  };

  return (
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
      onSubmit={save}
    />
  );
}

export function EditEntry() {
  const { offered } = usePage();
  const { record, data, error, refetch } = useRecord(thisEntry);
  const [round, setRound] = React.useState(0);

  if (!offered(updateEntry)) return <ErrorState kind="forbidden" />;
  if (record) {
    return (
      <Editing
        key={round}
        entry={record}
        onReload={() => void refetch().then(() => setRound((now) => now + 1))}
      />
    );
  }
  if (error) return <ReadFailure error={error} onRetry={() => void refetch()} />;
  return data === undefined ? <SkeletonText lines={6} /> : <ErrorState kind="not-found" />;
}
