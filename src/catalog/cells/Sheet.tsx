import { useLocale } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetSummary,
  SheetTrigger,
} from "@/components/ui/sheet";
import { formatNumber } from "@/lib/format";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

function SheetCell({ state, variant, t }: RenderArgs) {
  const locale = useLocale();

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm">
          {t("open")}
        </Button>
      </SheetTrigger>
      <SheetContent
        side={(variant.side ?? "bottom") as "bottom"}
        title={t("open")}
        closeLabel={t("close")}
      >
        {/* The state this entry is named for, and until the sheet was opened it
            was not rendered at all: the cell took `variant` and never `state`,
            so `long` and `default` were one closed button and one identical
            panel behind it.

            The scrolling is `SheetBody`'s now rather than this cell's, which is
            the point: this file was one of four call sites each writing
            its own `overflow-y-auto`, and the one that did not write it shipped
            a panel whose content ran off the screen. A cell that keeps its own
            copy would be documenting the thing that was wrong.

            **Paragraphs, not one long run**, and that is the whole of the fix.
            This said `.repeat(40)` under a comment claiming it exceeded
            `max-h-sheet`, and it did not: one string reflows, so its height is a
            function of the panel's *width*. 800 characters is 400px in a 320px
            `start` sheet and 112px in a `bottom` sheet spanning a 1280px
            viewport — under the 680px cap, in the combination that matters most,
            while the comment said otherwise. The all-pairs rule could not catch
            it either: 800 characters is still visibly not 20, so `long` and
            `default` were properly distinct and the state was still not showing
            the thing it is named for.

            Sixty block children have a floor no width can take away — roughly
            1,440px whatever the panel is — so the body scrolls in every
            combination, at the 1280x720 the gates run at and at any viewport
            taller than it up to about 1900px. */}
        <SheetBody scroll>
          {Array.from({ length: is(state, "long") ? 60 : 1 }, (_, line) => (
            <p key={line} className="text-theme-sm text-foreground-muted">
              {t("panel-body")}
            </p>
          ))}
        </SheetBody>
        {/* Structure, not a state — so it is in both cells, and `long` is still
            told apart from `default` by forty times the body.

            The summary is here for the same reason the footer is, and it is the
            half a still picture can show. The other half — the divider
            on a body that has been scrolled — cannot appear in a matrix: every
            cell is opened at the top of its content and no gate scrolls one, so
            `before` is false in all eight and `after` is suppressed by this
            footer. It is held by `tests/components/scroll-overflow.test.ts` and
            was checked by hand on this page instead. */}
        <SheetFooter
          layout="fill"
          summary={
            <SheetSummary
              items={[
                { label: t("summary-selected"), value: formatNumber(12, { locale }) },
                { label: t("summary-page"), value: formatNumber(5, { locale }) },
                { label: t("summary-total"), value: formatNumber(128, { locale }), emphasis: true },
              ]}
            />
          }
        >
          <Button size="sm">{t("open")}</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

export const sheetCell: CatalogRenderer = (args) => <SheetCell {...args} />;
