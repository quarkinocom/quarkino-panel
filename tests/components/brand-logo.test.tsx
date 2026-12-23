import assert from "node:assert/strict";
import { test } from "node:test";

import { fireEvent, render } from "@testing-library/react";
import * as React from "react";

import { BrandingProvider } from "@/components/common/BrandingProvider";
import BrandLogo from "@/components/common/BrandLogo";
import { fallbackBrand } from "@/config/brand";

const remote = {
  ...fallbackBrand,
  logo: { ...fallbackBrand.logo, mark: "https://cdn.example.test/logo.webp" },
};

test("a backend logo that fails to load gives way to the bundled mark", () => {
  const { container } = render(
    <BrandingProvider brand={remote}>
      <BrandLogo markOnly />
    </BrandingProvider>,
  );
  const img = container.querySelector("img");
  assert.ok(img);
  assert.equal(img.getAttribute("src"), remote.logo.mark);
  fireEvent.error(img);
  const after = container.querySelector("img");
  assert.ok(after);
  assert.ok(!after.getAttribute("src")?.startsWith("https://cdn.example.test"));
});
