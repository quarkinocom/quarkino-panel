import * as React from "react";
import { CATALOG_NOW } from "@/catalog/fixtures";
import { NotificationCentre } from "@/components/ui/notification-centre";
import type { NotificationSource } from "@/components/ui/notification-centre";
import { ClockProvider } from "@/hooks/useNow";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

function NotificationCentreCell({ state, t }: RenderArgs) {
  const source: NotificationSource | undefined = React.useMemo(() => {
    if (is(state, "read-only")) return undefined;
    return {
      list: () =>
        is(state, "loading")
          ? new Promise(() => {})
          : is(state, "error")
            ? Promise.reject(new Error("unavailable"))
            : Promise.resolve({
                items: is(state, "empty")
                  ? []
                  : [
                      {
                        id: "n1",
                        title: t("activity"),
                        // UTC, and that is not pedantry: `new Date(2026, 7,
                        // 31, 9, 30)` is nine-thirty *where the machine is*,
                        // so the same fixture read "3 hours ago" on a runner
                        // in UTC and "6 hours ago" on the machine this was
                        // written on. A fixed instant has to be fixed in the
                        // one thing a timezone cannot move.
                        at: new Date(Date.UTC(2026, 7, 31, 6, 0)).toISOString(),
                        href: "/profile",
                        read: false,
                      },
                    ],
                unread: is(state, "empty") ? 0 : 1,
              }),
      markRead: async () => {},
    };
  }, [state, t]);

  // A scope per cell, or all five share one cache entry and render the same
  // inbox — which is what happened, and what the scope prop exists for.
  // The row's timestamp is read against the fixture's instant rather than the
  // reader's clock, for the reason in `CATALOG_NOW`. It only shows once the
  // bell is open, which is why nothing had ever noticed it moving.
  return (
    <ClockProvider now={CATALOG_NOW}>
      <NotificationCentre source={source} scope={`catalog-${state}`} />
    </ClockProvider>
  );
}

export const notificationCentreCell: CatalogRenderer = (args) => (
  <NotificationCentreCell {...args} />
);
