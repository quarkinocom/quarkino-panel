import { sampleRows } from "@/catalog/fixtures";
import type { CatalogState } from "@/catalog/types";
import { SkeletonText } from "@/components/ui/skeleton";
import {
  ResponsiveTable,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import { cycle, is, type CatalogRenderer } from "../cell-kit";
import { NumberValue } from "@/components/ui/number-value";

/**
 * More rows than the cell can show without scrolling.
 *
 * `long` used to render `sampleRows` — the same two rows `default` renders —
 * so the state that exists to show a pinned first column carrying a table past
 * the fold was indistinguishable from the state it is contrasted with.
 */
const manyRows = Array.from({ length: 24 }, (_, index) => {
  const row = cycle(sampleRows, index);
  return { id: 100 + index, name: `${row.name} ${index + 1}`, project: row.project };
});

export const tableCell: CatalogRenderer = ({ state, t }) => {
  const rows =
    is(state, "empty" as CatalogState) || is(state, "zero")
      ? []
      : is(state, "long")
        ? manyRows
        : sampleRows;
  if (is(state, "loading")) return <SkeletonText lines={3} />;
  if (rows.length === 0) {
    return (
      <p className="text-theme-sm text-foreground-subtle py-6 text-center">
        {is(state, "zero") ? <NumberValue value={0} compact={false} /> : t("nothing-yet")}
      </p>
    );
  }
  return (
    <ResponsiveTable
      className="w-full"
      cards={rows.map((row) => (
        <article key={row.id} className="border-border rounded-panel border p-3">
          <p className="text-theme-sm text-foreground font-medium">{row.name}</p>
          <p className="text-theme-xs text-foreground-subtle">{row.project}</p>
        </article>
      ))}
    >
      <TableScroll pinFirstColumn label={t("table-label")}>
        <Table className="min-w-96">
          {/* Named, and visually hidden because the cell's own heading
              already says what the table is. */}
          <TableCaption visuallyHidden>{t("table-label")}</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>{t("name")}</TableHead>
              <TableHead>{t("overview")}</TableHead>
              <TableHead numeric>{t("amount")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow
                key={row.id}
                // One row selected, so the hook a caller sets is on the page.
                data-state={index === 0 ? "selected" : undefined}
              >
                <TableHead scope="row" className="text-theme-sm text-foreground">
                  {row.name}
                </TableHead>
                <TableCell>{row.project}</TableCell>
                <TableCell numeric>
                  <NumberValue value={row.id * 37} compact={false} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableScroll>
    </ResponsiveTable>
  );
};
