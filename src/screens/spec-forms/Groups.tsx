"use client";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Heading } from "@/components/ui/heading-level";
import {
  addSpecFormKey,
  reorderSpecFormGroups,
  reorderSpecFormKeys,
} from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { ActionMenu } from "@/lib/pages/actions";
import type { ColumnBindings, RowSource } from "@/lib/pages/binding";
import { Chips } from "@/lib/pages/cells";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";
import { PageTable, useRows } from "@/lib/pages/PageTable";
import { blocksOf } from "@/lib/pages/schema";

import { OrderDialog } from "./OrderDialog";
import {
  EDIT_KEY,
  GROUP_ACTIONS,
  keyColumns,
  keysOf,
  type Group,
  type SpecForm,
} from "./spec-forms";

/** Every group of the form with its own keys under it, in the order a product shows them. */
export function Groups({ record: form }: { record: SpecForm }) {
  const { offered, reading } = usePage();
  const { words } = reading;
  const [ordering, setOrdering] = React.useState(false);

  if (form.groups.length === 0) {
    return (
      <EmptyState title={words("no-groups")} description={words("no-groups-body")} action={null} />
    );
  }
  return (
    <div className="flex flex-col gap-8">
      {offered(reorderSpecFormGroups) && form.groups.length > 1 && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="self-start"
          startIcon={<PageIcon name="sort" />}
          onClick={() => setOrdering(true)}
        >
          {words("order-groups")}
        </Button>
      )}
      {form.groups.map((group) => (
        <GroupKeys key={group.id} group={group} />
      ))}
      {ordering && (
        <OrderDialog
          title={words("order-groups")}
          items={form.groups}
          operation={reorderSpecFormGroups}
          onClose={() => setOrdering(false)}
        />
      )}
    </div>
  );
}

function GroupKeys({ group }: { group: Group }) {
  const { config, offered, reading, viewHref } = usePage();
  const { words } = reading;
  const [query, setQuery] = React.useState(() => emptyListQuery());
  const [ordering, setOrdering] = React.useState(false);
  const source = React.useMemo(() => keysOf(group.id) as RowSource<unknown>, [group.id]);
  const rows = useRows(source, query);

  const block = blocksOf(config.views.detail!).find(({ id }) => id === "keys");
  const drawn = block?.type === "table" ? block : undefined;
  const rowActions = React.useMemo(() => [EDIT_KEY, ...(drawn?.rowActions ?? [])], [drawn]);
  if (!drawn) return null;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Heading className="text-foreground font-semibold">
              <bdi>{group.name}</bdi>
            </Heading>
            {!group.isActive && <Chips chips={[{ label: words("inactive"), tone: "neutral" }]} />}
          </div>
          {group.description && (
            <p dir="auto" className="text-theme-sm text-foreground-muted">
              {group.description}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {offered(addSpecFormKey) && (
            <Button asChild size="sm" variant="outline">
              <Link href={`${viewHref("keyForm")}?${new URLSearchParams({ group: group.id })}`}>
                <PageIcon name="plus" />
                {words("add-key", { name: group.name })}
              </Link>
            </Button>
          )}
          {offered(reorderSpecFormKeys) && group.keys.length > 1 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label={words("order-keys-of", { name: group.name })}
              startIcon={<PageIcon name="sort" />}
              onClick={() => setOrdering(true)}
            >
              {words("order-keys")}
            </Button>
          )}
          <ActionMenu
            actions={GROUP_ACTIONS}
            subject={{ record: group, name: group.name, params: { groupId: group.id } }}
          />
        </div>
      </div>
      <PageTable
        source={source}
        columns={drawn.columns}
        bindings={keyColumns as ColumnBindings<unknown>}
        rowActions={rowActions}
        label={words("keys-of", { name: group.name })}
        rows={rows}
        query={query}
        onQueryChange={setQuery}
        empty={<EmptyState title={words("no-keys")} action={null} />}
      />
      {ordering && (
        <OrderDialog
          title={words("order-keys-of", { name: group.name })}
          items={group.keys.map(({ id, label }) => ({ id, name: label }))}
          operation={reorderSpecFormKeys}
          params={{ groupId: group.id }}
          onClose={() => setOrdering(false)}
        />
      )}
    </div>
  );
}
