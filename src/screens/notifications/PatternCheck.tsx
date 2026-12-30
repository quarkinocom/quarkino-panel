"use client";
import { Alert } from "@/components/ui/alert";
import type { Answer } from "@/lib/api/shapes";
import { usePage } from "@/lib/pages/PageProvider";

/** What the gateway thinks of a pattern that was just bound, where it could be asked. */
export function PatternCheck({
  answer: { check },
}: {
  answer: Answer<"bindNotificationChannelPattern">;
}) {
  const { config, reading, t } = usePage();
  const { words } = reading;
  const bound = t(config.dialogs.bindPattern!.toast!);
  return (
    <Alert
      variant={!check ? "info" : check.usable === false ? "warning" : "success"}
      title={!check ? bound : words(check.usable === false ? "pattern-unusable" : "pattern-usable")}
      message={
        !check
          ? words("pattern-unasked")
          : check.status
            ? words("pattern-status", { status: check.status })
            : bound
      }
    />
  );
}
