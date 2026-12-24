"use client";
import * as React from "react";

import { Combobox, type ComboboxFetcher, type ComboboxOption } from "@/components/ui/combobox";
import { FormField } from "@/components/ui/form-field";
import { getUser, listUsers } from "@/lib/api/generated/quarkino-operations";
import { useApi } from "@/lib/api/react/hooks";
import type { Answer, Row } from "@/lib/api/shapes";
import { fillPath } from "@/lib/pages/schema";

import { nameOf } from "./users";

type Listed = Row<"listUsers", "users">;

/** Fewer letters than this find too many people to be worth asking about. */
const SEARCH_FROM = 2;

const optionOf = (user: Pick<Listed, "id" | "email" | "firstName" | "lastName" | "phone">) => ({
  value: user.id,
  label: nameOf(user) || user.id,
  description: [user.email, user.phone].filter(Boolean).join(" · ") || undefined,
});

/**
 * One person, found by name, email or phone, and handed over by id. The one the
 * page already names is read once, so the box says who it is rather than an id.
 */
export function UserPicker({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description?: string;
  value: string | null;
  onChange: (userId: string | null) => void;
}) {
  const api = useApi();
  const [named, setNamed] = React.useState<ComboboxOption | null>(null);
  const known = React.useRef(new Map<string, ComboboxOption>());

  React.useEffect(() => {
    if (!value || named?.value === value) return;
    const controller = new AbortController();
    api
      .request<Answer<"getUser">>({
        method: "GET",
        path: fillPath(getUser.path, { id: value }),
        signal: controller.signal,
      })
      .then(({ user }) => setNamed(optionOf(user)))
      // Whoever it was cannot be read: the box stays empty and the list says the rest.
      .catch(() => undefined);
    return () => controller.abort();
  }, [api, value, named?.value]);

  const fetcher = React.useCallback<ComboboxFetcher>(
    async ({ query, signal }) => {
      const q = query.trim();
      if (q.length < SEARCH_FROM) return [];
      const answer = await api.request<Answer<"listUsers">>({
        method: "GET",
        path: listUsers.path,
        query: { q, pageSize: "20" },
        signal,
      });
      return answer.users.map((user) => {
        const option = optionOf(user);
        known.current.set(option.value, option);
        return option;
      });
    },
    [api],
  );

  const chosen = value && named?.value === value ? named : null;
  return (
    <FormField label={label} description={description}>
      <Combobox
        fetcher={fetcher}
        minChars={SEARCH_FROM}
        value={chosen?.value ?? null}
        selectedOptions={chosen ? [chosen] : []}
        onValueChange={(id) => {
          setNamed(id === null ? null : (known.current.get(id) ?? null));
          onChange(id);
        }}
      />
    </FormField>
  );
}
