"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { ListQuery } from "@/lib/api/list-query";
import { listUsers } from "@/lib/api/generated/quarkino-operations";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { UserPicker } from "../users/UserPicker";

interface Asked {
  query: ListQuery;
  onQueryChange: (next: ListQuery) => void;
}

/** The query with one filter set, or without it, from its first page. */
const narrowed = (query: ListQuery, key: string, value: string | null): ListQuery => {
  const others = { ...query.filters };
  delete others[key];
  return { ...query, filters: value ? { ...others, [key]: value } : others, page: 1 };
};

const asText = (value: unknown) => (typeof value === "string" ? value : "");

/** What the log leaves out, and the one record it can be narrowed to. */
export function LogAbove({ query, onQueryChange }: Asked) {
  const { words } = usePage().reading;
  const asked = asText(query.filters?.targetId);
  return (
    <div className="flex flex-col gap-4">
      <Note tone="info">{words("outside")}</Note>
      <form
        // Another record, from a row's menu say, starts the box over.
        key={asked}
        className="flex max-w-md items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const typed = new FormData(event.currentTarget).get("targetId");
          onQueryChange(narrowed(query, "targetId", asText(typed).trim() || null));
        }}
      >
        <FormField
          label={words("target-id")}
          description={words("target-id-help")}
          className="grow"
        >
          <Input name="targetId" dir="ltr" defaultValue={asked} />
        </FormField>
        <Button type="submit" variant="outline">
          {words("target-id-show")}
        </Button>
      </form>
    </div>
  );
}

/** What an empty visit does not mean, and whose account was gone into. */
export function VisitsAbove({ query, onQueryChange }: Asked) {
  const { offered, reading } = usePage();
  const { words } = reading;
  return (
    <div className="flex flex-col gap-4">
      <Note tone="warning">
        <strong className="block font-medium">{words("zero-title")}</strong>
        {words("zero-body")}
      </Note>
      {offered(listUsers) && (
        <div className="max-w-md">
          <UserPicker
            label={words("visited")}
            description={words("visited-help")}
            value={asText(query.filters?.subjectId) || null}
            onChange={(userId) => onQueryChange(narrowed(query, "subjectId", userId))}
          />
        </div>
      )}
    </div>
  );
}
