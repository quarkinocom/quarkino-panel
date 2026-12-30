"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Sheet, SheetBody, SheetContent, SheetFooter } from "@/components/ui/sheet";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import { nameOf, PRIORITIES, STATUSES } from "./desk";
import { useMe, useOperatorsOf, useTeams } from "./desk-reads";

interface Asked {
  values: Readonly<Record<string, string>>;
  apply: (values: Record<string, string | undefined>) => void;
}

/** What narrows the queue. Nothing is asked of the server until it is shown. */
export function FiltersDialog({ record, onClose }: CustomDialogProps) {
  const { values, apply } = record as Asked;
  const { reading, t } = usePage();
  const { words } = reading;
  const tCommon = useTranslations("common.actions");
  const me = useMe();
  const [asked, setAsked] = React.useState<Record<string, string | undefined>>({ ...values });
  const teams = useTeams();
  const { data } = useOperatorsOf(asked.departmentId);
  const label = (key: string) => t(`dialogs.filters.fields.${key}.label`);
  const set = (key: string) => (event: { target: { value: string } }) =>
    setAsked((now) => ({ ...now, [key]: event.target.value || undefined }));
  const choice = (
    key: string,
    named: string,
    any: string,
    options: readonly { value: string; label: string }[],
  ) => (
    <FormField label={label(named)}>
      <NativeSelect value={asked[key] ?? ""} onChange={set(key)}>
        <option value="">{words(any)}</option>
        {options.map((one) => (
          <option key={one.value} value={one.value}>
            {one.label}
          </option>
        ))}
      </NativeSelect>
    </FormField>
  );
  const people = (data?.operators ?? []).map((one) => ({
    value: one.id,
    label: one.id === me ? words("me") : nameOf(one) || one.id,
  }));
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent side="end" title={t("dialogs.filters.title")} closeLabel={tCommon("close")}>
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            apply({ ...asked, q: asked.q?.trim() || undefined, page: undefined });
            onClose();
          }}
        >
          <SheetBody scroll className="flex flex-col gap-4">
            <FormField label={label("q")}>
              <Input
                value={asked.q ?? ""}
                maxLength={120}
                dir="auto"
                placeholder={t("dialogs.filters.fields.q.placeholder")}
                onChange={set("q")}
              />
            </FormField>
            {choice(
              "departmentId",
              "dep",
              "any-team",
              (teams ?? []).map(({ id, name }) => ({ value: id, label: name })),
            )}
            {choice("assigneeId", "who", "anyone", people)}
            {choice("kind", "kind", "tickets-and-chats", [
              { value: "ticket", label: words("a-ticket") },
              { value: "chat", label: words("a-chat") },
            ])}
            {choice("sessionState", "sess", "any", [
              { value: "QUEUED", label: words("chat-waiting") },
              { value: "ACTIVE", label: words("chat-served") },
            ])}
            {choice(
              "status",
              "st",
              "any",
              STATUSES.map((one) => ({ value: one, label: words(`status-${one}`) })),
            )}
            {choice(
              "priority",
              "pr",
              "any",
              PRIORITIES.map((one) => ({ value: one, label: words(`priority-${one}`) })),
            )}
            <FormField label={label("tag")}>
              <Input
                value={asked.tag ?? ""}
                maxLength={64}
                dir="auto"
                placeholder={t("dialogs.filters.fields.tag.placeholder")}
                onChange={set("tag")}
              />
            </FormField>
          </SheetBody>
          <SheetFooter>
            <Button type="button" variant="outline" onClick={() => setAsked({})}>
              {words("clear-filters")}
            </Button>
            <Button type="submit">{t("dialogs.filters.confirm.label")}</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
