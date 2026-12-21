/** A dialog the design calls a confirmation, and the screen draws itself. */
import assert from "node:assert/strict";
import test from "node:test";
import { fireEvent, screen } from "@testing-library/react";
import { useTranslations } from "next-intl";
import * as React from "react";

import type { CustomDialogProps, PageBinding } from "../../src/lib/pages/binding.ts";
import { PageFromSpec } from "../../src/lib/pages/PageFromSpec.tsx";
import { binding } from "../../src/screens/instance/binding.ts";
import { config } from "../../src/screens/instance/config.ts";
import { renderScreen } from "../support/screen.tsx";

const Own = ({ record }: CustomDialogProps) => <p>Its own, for {(record as { id: string }).id}</p>;
const own: PageBinding = {
  ...binding,
  dialogs: { ...binding.dialogs, retry: { kind: "custom", Component: Own } },
};

function Failed() {
  const t = useTranslations("screens.instance");
  return (
    <PageFromSpec config={config} binding={own} t={t} view="failed" params={{ queue: "exports" }} />
  );
}

test("a row's menu opens the screen's own dialog instead of a plain confirmation", async () => {
  assert.equal(config.dialogs.retry!.kind, "confirm");
  const { sent } = renderScreen(<Failed />, {
    permissions: [],
    capabilities: ["instance:manage"],
  });
  fireEvent.keyDown(await screen.findByRole("button", { name: "Actions for 4182" }), {
    key: "Enter",
  });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Retry once" }));
  assert.ok(await screen.findByText("Its own, for 4182"));
  assert.ok(screen.queryByRole("alertdialog") === null);
  assert.ok(sent.every(({ method }) => method === "GET"));
});
