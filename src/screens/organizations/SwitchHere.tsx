"use client";
import { Button } from "@/components/ui/button";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import { useWorkspace } from "@/lib/workspace/WorkspaceProvider";

/** Teams are listed for the organisation the operator acts in, and this is another. */
export function SwitchHere({ record: { id, key } }: { record: { id: string; key: string } }) {
  const { reading, t } = usePage();
  const { workspaces, select } = useWorkspace();
  // One of the operator's own, or there is nothing to switch to.
  const own = workspaces.find((one) => one.id === key || one.id === id);
  return (
    <Note tone="info">
      <span className="flex flex-col items-start gap-3">
        {t("views.detail.tabs.teams.main.switch-to-this-organisation-to-see-its-teams.body")}
        {own && (
          <Button type="button" size="sm" variant="outline" onClick={() => select(own.id)}>
            {reading.words("switch")}
          </Button>
        )}
      </span>
    </Note>
  );
}
