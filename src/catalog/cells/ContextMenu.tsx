import { sampleMenuItems } from "@/catalog/fixtures";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * A component rather than the cell function itself, because it reads a hook.
 *
 * `CatalogRenderer` is *called* by the page, not rendered as an element, so a
 * hook written directly in the arrow would sit outside React's component
 * identity — it happens to run in a stable order today and `rules-of-hooks`
 * is right to refuse it anyway.
 */
function ContextMenuCell({ state, t }: Pick<RenderArgs, "state" | "t">) {
  // The instruction names the gesture the device in hand actually has.
  // `@radix-ui/react-context-menu` 2.3.7 opens this on a 700ms long-press as
  // well as on a right-click — measured on this page at 375px with a coarse
  // pointer, and all three items were there — so a tablet reader was being
  // told the cell was dead when it was one press away. It is also what
  // corrects the entry's stated reason for never making a context menu the
  // only route: discoverability, not touch.
  const coarse = useMediaQuery("(pointer: coarse)");
  const instruction = t(coarse ? "press-and-hold" : "right-click");

  return (
    <ContextMenu>
      <ContextMenuTrigger
        // A tab stop so a keyboard can reach it and open the menu with
        // Shift+F10 — and so a stop that says what it is: a bare
        // `<span>` with a tab stop is announced as nothing. A region, named by
        // the words on it, because a region's name is not taken from its content.
        tabIndex={0}
        role="region"
        aria-label={instruction}
        className="border-border-strong text-foreground-subtle rounded-control flex h-20 items-center justify-center border border-dashed px-4 text-center text-sm"
      >
        {instruction}
      </ContextMenuTrigger>
      <ContextMenuContent>
        {sampleMenuItems.map((label) => (
          <ContextMenuItem key={label} disabled={is(state, "disabled")}>
            {label}
          </ContextMenuItem>
        ))}
        <ContextMenuSeparator />
        {/* The same command in the other menu, because a row's *Delete* is
            reached by right-click at least as often as by a kebab, and the two
            must not read differently. */}
        <ContextMenuItem variant="destructive" disabled={is(state, "disabled")}>
          {t("delete")}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

export const contextMenuCell: CatalogRenderer = ({ state, t }) => (
  <ContextMenuCell state={state} t={t} />
);
