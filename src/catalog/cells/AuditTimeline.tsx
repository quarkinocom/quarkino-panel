import * as React from "react";
import { CATALOG_NOW, sampleAuditEvents } from "@/catalog/fixtures";
import { AuditTimeline } from "@/components/ui/audit-timeline";
import { ClockProvider } from "@/hooks/useNow";
import { cycle, is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

function AuditTimelineCell({ state }: RenderArgs) {
  const events = React.useMemo(() => {
    if (is(state, "empty")) return [];
    if (!is(state, "long")) return sampleAuditEvents;
    // 400 rows built from the four shapes, so the windowed path renders every
    // kind of row rather than four hundred copies of the simplest one.
    return Array.from({ length: 400 }, (_, index) => {
      const base = cycle(sampleAuditEvents, index);
      return { ...base, id: `${base.id}-${index}` };
    });
  }, [state]);

  // The fixture's own instant, not the reader's. Without it this cell says
  // "3 hours ago" today and "last year" on the day somebody reviews the
  // screenshot it is committed as — and the gate that photographs it can only
  // pin the browser's clock, never the server's.
  return (
    <ClockProvider now={CATALOG_NOW}>
      <AuditTimeline
        events={events as never}
        loading={is(state, "loading")}
        height={320}
        className="w-full"
      />
    </ClockProvider>
  );
}

export const auditTimelineCell: CatalogRenderer = (args) => <AuditTimelineCell {...args} />;
