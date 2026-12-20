"use client";

import * as React from "react";

import { sampleLongSecret, sampleSecret } from "@/catalog/fixtures";
import { Button } from "@/components/ui/button";
import { SecretOnce } from "@/components/ui/secret-once";
import type { CatalogState } from "@/catalog/types";
import { is, type CatalogRenderer } from "../cell-kit";

function SecretOnceCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
  const [secret, setSecret] = React.useState<string | null>(null);
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => setSecret(is(state, "long") ? sampleLongSecret : sampleSecret)}
      >
        {t("secret-once-open")}
      </Button>
      <SecretOnce secret={secret} title={t("secret-once-title")} onDone={() => setSecret(null)} />
    </>
  );
}

export const secretOnceCell: CatalogRenderer = ({ state, t }) => (
  <SecretOnceCell state={state} t={t} />
);
