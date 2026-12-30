"use client";
import Link from "next/link";
import * as React from "react";

import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { SkeletonText } from "@/components/ui/skeleton";
import { getForm, listSubmissions } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { leadsHref, type Form } from "./forms";

const formOf = (id: string): RecordSource<Form> => ({
  operation: getForm,
  params: () => ({ id }),
  pick: (answer: Answer<"getForm">) => answer.form,
});

/** Only a form's own read says it; the list's rows and a write's answer do not. */
export function UsesOf({ id }: { id: string }) {
  const { words } = usePage().reading;
  const { record: form, error, refetch } = useRecord(formOf(id));
  if (error) return <ReadFailure error={error} onRetry={() => void refetch()} />;
  if (!form) return <SkeletonText lines={2} />;
  const uses = form.usedBy ?? [];
  return (
    <div className="flex flex-col gap-3">
      {uses.length === 0 ? (
        <p className="text-theme-sm text-foreground-muted">{words("used-nowhere")}</p>
      ) : (
        <ItemGroup separated>
          {uses.map(({ kind, key, name }) => (
            <Item key={`${kind}/${key}`}>
              <ItemContent>
                <ItemTitle>
                  {kind === "helpdesk_intake"
                    ? words("use-helpdesk")
                    : words("use-content-type", { name: name ?? key })}
                </ItemTitle>
                <ItemDescription>
                  {words(
                    kind === "helpdesk_intake" ? "use-helpdesk-body" : "use-content-type-body",
                  )}
                </ItemDescription>
              </ItemContent>
            </Item>
          ))}
        </ItemGroup>
      )}
      <p className="text-theme-xs text-foreground-muted">{words("used-storefront")}</p>
    </div>
  );
}

/** One row of the leads, asked for its total alone. */
const leadsOf = (slug: string): RecordSource<number> => ({
  operation: listSubmissions,
  query: () => ({ formSlug: slug, pageSize: "1" }),
  pick: (answer: Answer<"listSubmissions">) => answer.total,
});

function Leads({ slug }: { slug: string }) {
  const { offered, reading } = usePage();
  const { words } = reading;
  const { record: count } = useRecord(offered(listSubmissions) ? leadsOf(slug) : undefined);
  if (count === undefined) return null;
  return (
    <p className="text-theme-sm text-foreground flex flex-wrap items-baseline gap-x-3">
      {words("leads", { count })}
      {count > 0 && (
        <Link
          href={leadsHref(slug)}
          className="text-primary-strong focus-visible:outline-ring rounded-mark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {words("see-leads")}
        </Link>
      )}
    </p>
  );
}

/** Beside a form's settings: what asks for it, and how many have answered it. */
export function FormUses() {
  const { params } = usePage();
  const { record: form } = useRecord(formOf(params.id!));
  return (
    <div className="flex flex-col gap-4">
      {form?.slug && <Leads slug={form.slug} />}
      <UsesOf id={params.id!} />
    </div>
  );
}
