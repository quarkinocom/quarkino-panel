import { Inbox } from "lucide-react";
import * as React from "react";

import {
  sampleList,
  sampleListScopes,
  sampleListScopesLong,
  sampleListScopesMinimal,
  sampleListScopesQuery,
  sampleRequestId,
} from "@/catalog/fixtures";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ListShell, type ListShellStatus } from "@/components/ui/list-shell";
import type { ListScope } from "@/components/ui/list-scope";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * `ListShell` in the catalogue, holding its own scope the way a screen does.
 *
 * The children are a plain stand-in for the records rather than a real
 * `DataTable`. Seven cells of a virtualising table would be the table's cost
 * paid on this entry's page for a component that draws none of it — what a
 * reader is here to see is the chrome, and `/catalog/DataTable` is where the
 * table is. The entry's example shows the two together.
 */
function ListShellCell({ state, t }: RenderArgs) {
  const scopes: ListScope[] = is(state, "minimal")
    ? sampleListScopesMinimal
    : is(state, "long")
      ? sampleListScopesLong
      : is(state, "empty")
        ? // A list with nothing in it has nothing to divide into scopes, and
          // the strip would offer four ways to look at the same nothing.
          []
        : is(state, "zero")
          ? sampleListScopes
          : sampleListScopesQuery;

  const [scope, setScope] = React.useState(() => scopes[0]?.id ?? "");

  // A scope that is no longer declared is a throw in development, so the cell
  // has to answer the same question a screen does: the fixtures differ per
  // state and the state is fixed per cell, but the reader can click.
  const active = scopes.some((one) => one.id === scope) ? scope : (scopes[0]?.id ?? "");

  const status: ListShellStatus = is(state, "loading")
    ? "loading"
    : is(state, "error")
      ? "error"
      : is(state, "empty")
        ? "empty"
        : is(state, "zero")
          ? "no-matches"
          : "ready";

  return (
    // A containing block of its own, so on a phone the floating action floats in
    // its cell and not over every other one.
    <div className="w-full min-w-0 transform-gpu">
      <ListShell
        status={status}
        title={is(state, "long") ? sampleList.longTitle : sampleList.title}
        icon={is(state, "minimal") ? undefined : <Inbox />}
        description={
          is(state, "minimal")
            ? undefined
            : is(state, "long")
              ? sampleList.longDescription
              : sampleList.description
        }
        meta={is(state, "minimal") ? undefined : sampleList.meta}
        breadcrumb={is(state, "minimal") ? undefined : sampleList.breadcrumb}
        actions={
          is(state, "minimal") ? undefined : (
            <>
              <Button size="sm" variant="outline">
                {t("import")}
              </Button>
              {is(state, "long") && (
                <Button size="sm" variant="outline">
                  {t("more")}
                </Button>
              )}
            </>
          )
        }
        primaryAction={is(state, "minimal") ? undefined : <Button size="sm">{t("create")}</Button>}
        scopes={scopes}
        scope={active}
        onScopeChange={setScope}
        empty={
          <EmptyState
            title={t("empty-title")}
            description={t("empty-body")}
            action={<Button size="sm">{t("empty-action")}</Button>}
          />
        }
        noMatches={
          // A different node from `empty`, and that is the whole distinction:
          // this one widens the query, that one creates the first record.
          <EmptyState
            title={t("no-matches-title")}
            description={t("zero-body")}
            action={
              <Button size="sm" variant="outline">
                {t("no-matches-action")}
              </Button>
            }
          />
        }
        errorMessage={t("error-body")}
        requestId={sampleRequestId}
        onRetry={() => {}}
        className="w-full"
      >
        <ul className="border-border divide-border rounded-surface divide-y border">
          {[t("long-record"), t("name"), t("status")].map((row) => (
            <li key={row} className="text-theme-sm text-foreground-muted min-w-0 truncate p-3">
              {row}
            </li>
          ))}
        </ul>
      </ListShell>
    </div>
  );
}

export const listShellCell: CatalogRenderer = (args) => <ListShellCell {...args} />;
