import assert from "node:assert/strict";
import test from "node:test";

/**
 * What a table says when its list could not be read: a part switched off on
 * this install is not an error to try again.
 */
import * as React from "react";
import { screen } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { DataTable, type DataColumn } from "../../src/components/ui/data-table.tsx";
import { EmptyState } from "../../src/components/ui/empty-state.tsx";
import type { AppError } from "../../src/lib/api/app-error.ts";
import type { ListEndpoint } from "../../src/lib/api/list-query.ts";

interface Row {
  id: string;
}

const COLUMNS: DataColumn<Row>[] = [
  { id: "id", header: "Id", rowHeader: true, cell: (row) => row.id },
];
const ENDPOINT: ListEndpoint = { pagination: "page-size" };

function Failed({ error, onRetry }: { error: AppError; onRetry?: () => void }) {
  return (
    <DataTable<Row>
      columns={COLUMNS}
      endpoint={ENDPOINT}
      query={{ page: 1, pageSize: 10 }}
      onQueryChange={() => {}}
      error={error}
      onRetry={onRetry}
      rowKey={(row) => row.id}
      label="Records"
      empty={<EmptyState title="None" action={null} />}
    />
  );
}

test("a list switched off on this install says so, and offers no retry", () => {
  renderPanel(
    <Failed
      error={{ code: "NOT_FOUND", message: "Not found.", status: 404, switchedOff: true }}
      onRetry={() => {}}
    />,
  );
  assert.ok(screen.getByText("This part is switched off"));
  assert.equal(screen.queryByRole("button", { name: /try again/i }), null);
  // The server's own words for it are not the panel's.
  assert.equal(screen.queryByText("Not found."), null);
});

test("an ordinary failure still offers to try again", () => {
  renderPanel(
    <Failed error={{ code: "INTERNAL", message: "Broke.", status: 500 }} onRetry={() => {}} />,
  );
  assert.ok(screen.getByRole("button", { name: /try again/i }));
});
