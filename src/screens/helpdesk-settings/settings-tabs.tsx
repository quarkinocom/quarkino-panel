"use client";
import Link from "next/link";

import {
  getDepartment,
  getHelpdeskDepartmentSettings,
  listDepartments,
  listHelpdeskOperators,
  listHelpdeskWidgets,
} from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import type { Answer } from "@/lib/api/shapes";
import { cn } from "@/lib/cn";
import type { PageParams } from "@/lib/pages/binding";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { named } from "../helpdesk/desk";

interface Tab {
  view: string;
  operation: Operation;
}

/** Pages that belong together, each only where it may be read. */
function Tabs({
  label,
  tabs,
  at,
  params,
}: {
  label: string;
  tabs: readonly Tab[];
  at: string;
  params?: PageParams;
}) {
  const { offered, reading, viewHref } = usePage();
  const shown = tabs.filter(({ operation }) => offered(operation));
  if (shown.length < 2) return null;
  return (
    <nav aria-label={label} className="border-border flex gap-1 overflow-x-auto border-b">
      {shown.map(({ view }) => (
        <Link
          key={view}
          href={viewHref(view, params)}
          aria-current={view === at ? "page" : undefined}
          className={cn(
            "text-theme-sm focus-visible:outline-ring flex min-h-11 shrink-0 items-center border-b-2 px-4 font-medium focus-visible:outline-2 focus-visible:-outline-offset-2",
            view === at
              ? "border-primary text-foreground"
              : "text-foreground-muted hover:text-foreground border-transparent",
          )}
        >
          {reading.words(`tab-${view}`)}
        </Link>
      ))}
    </nav>
  );
}

const SCREEN: readonly Tab[] = [
  { view: "teams", operation: listDepartments },
  { view: "widgets", operation: listHelpdeskWidgets },
];
function ScreenTabs({ at }: { at: string }) {
  return <Tabs label={usePage().reading.words("tabs")} tabs={SCREEN} at={at} />;
}
export const TeamsTabs = () => <ScreenTabs at="teams" />;
export const WidgetsTabs = () => <ScreenTabs at="widgets" />;

const TEAM: readonly Tab[] = [
  { view: "team", operation: getHelpdeskDepartmentSettings },
  { view: "agents", operation: listHelpdeskOperators },
];

/** Which team it is, and its two pages. The name takes another right than the pages do. */
function TeamHead({ at }: { at: string }) {
  const { params, reading } = usePage();
  const { record } = useRecord({
    operation: getDepartment,
    pick: ({ department }: Answer<"getDepartment">) => department,
  });
  return (
    <div className="flex flex-col gap-2">
      {record && (
        <p className="text-foreground font-medium">
          <bdi>{named(record.name, reading)}</bdi>
        </p>
      )}
      <Tabs label={reading.words("team-tabs")} tabs={TEAM} at={at} params={{ id: params.id! }} />
    </div>
  );
}
export const TeamQueueHead = () => <TeamHead at="team" />;
export const TeamAgentsHead = () => <TeamHead at="agents" />;
