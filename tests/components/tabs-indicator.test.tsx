import assert from "node:assert/strict";
import test from "node:test";

/**
 * What the server sends before any indicator exists.
 *
 * The indicator is measured in a layout effect, which a server never runs, so
 * the first HTML has no indicator — and the chosen tab has to mark itself
 * there, or a page arrives with no tab looking chosen until hydration.
 */
import * as React from "react";
import { renderToString } from "react-dom/server";

import { Tabs, TabsList, TabsTrigger } from "../../src/components/ui/tabs.tsx";

for (const variant of ["line", "segmented"] as const) {
  test(`${variant}: the server's HTML has no indicator, and the chosen tab marks itself`, () => {
    const html = renderToString(
      <Tabs defaultValue="b">
        <TabsList variant={variant}>
          <TabsTrigger value="a">A</TabsTrigger>
          <TabsTrigger value="b">B</TabsTrigger>
        </TabsList>
      </Tabs>,
    );
    assert.doesNotMatch(html, /aria-hidden="true"/);
    const own =
      variant === "line" ? "data-[state=active]:border-primary" : "data-[state=active]:bg-surface";
    assert.ok(html.includes(own), `the trigger lost its own mark before anything replaced it`);
  });
}
