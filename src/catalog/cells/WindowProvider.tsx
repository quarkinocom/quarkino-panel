import * as React from "react";
import { sampleMenuItems, sampleWindows } from "@/catalog/fixtures";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/components/ui/toast";
import { WindowProvider, useWindowManager } from "@/components/ui/window";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";
import { NumberValue } from "@/components/ui/number-value";

/**
 * `WindowProvider` in the catalogue.
 *
 * The windows themselves render into the shared portal root, above everything,
 * which is the point — so the cell is the *opener*, and what it demonstrates
 * is that a window is not confined to the box that opened it.
 */
function WindowsCell({ state, t }: RenderArgs) {
  const windows = useWindowManager();
  const count = is(state, "minimal") ? 1 : is(state, "long") ? sampleWindows.length : 2;

  return (
    <div className="flex w-full flex-col items-start gap-2">
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          sampleWindows.slice(0, count).forEach((window, index) =>
            windows.open({
              ...window,
              content: <WindowBody t={t} />,
              width: 420,
              height: 260 + index * 20,
            }),
          )
        }
      >
        {t("open")}
      </Button>
      <p className="text-theme-xs text-foreground-subtle">
        {t("keys-hint")} · <NumberValue value={windows.state.windows.length} />
      </p>
    </div>
  );
}

/**
 * What a window holds in the catalogue: a dropdown and a dialog.
 *
 * They are here because `window-manager`'s review questions are about
 * *combinations* — a dropdown inside a window, a dialog opened from one, a
 * toast above both — and those are the cases the layering scale exists to get
 * right. A window that only ever holds a paragraph proves nothing about them.
 */
function WindowBody({ t }: { t: (key: string) => string }) {
  const [confirming, setConfirming] = React.useState(false);
  const toast = useToast();

  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-theme-sm text-foreground-muted">{t("panel-body")}</p>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline">
            {t("actions")}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {sampleMenuItems.map((item) => (
            <DropdownMenuItem key={item}>{item}</DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button size="sm" variant="danger" onClick={() => setConfirming(true)}>
        {t("delete")}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => toast({ title: t("saved") })}>
        {t("save")}
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        tone="danger"
        title={t("confirm-title")}
        description={t("panel-body")}
        confirmLabel={t("delete")}
        cancelLabel={t("close")}
        onConfirm={() => setConfirming(false)}
      />
    </div>
  );
}

export const windowProviderCell: CatalogRenderer = (args) => (
  <WindowProvider>
    <WindowsCell {...args} />
  </WindowProvider>
);
