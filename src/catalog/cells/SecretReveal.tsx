"use client";

import { sampleSecret } from "@/catalog/fixtures";
import { SecretReveal, SecretRevealView } from "@/components/ui/secret-reveal";
import { is, type CatalogRenderer } from "../cell-kit";

const nothing = () => {};

export const secretRevealCell: CatalogRenderer = ({ state, t }) => {
  const label = t("secret-reveal-label");
  // The drawn states without a server: the live control only reaches them
  // after a press, and the catalogue presses nothing that is not a surface.
  if (is(state, "loading")) {
    return (
      <SecretRevealView
        state={{ kind: "loading" }}
        label={label}
        onReveal={nothing}
        onHide={nothing}
      />
    );
  }
  if (is(state, "error")) {
    // The refusal, which is the one a screen would otherwise get wrong: a 403
    // is the server's answer, drawn, with nothing offered to try again.
    return (
      <SecretRevealView
        state={{ kind: "refused" }}
        label={label}
        onReveal={nothing}
        onHide={nothing}
      />
    );
  }
  // Live, masked. Pressing it reveals the fixture's plainly fake value; the
  // baseline records it masked, because nothing presses it.
  return <SecretReveal label={label} reveal={() => Promise.resolve(sampleSecret)} />;
};
