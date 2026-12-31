"use client";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { isAppError } from "@/lib/api/app-error";
import { mintMediaPrivateLink } from "@/lib/api/generated/quarkino-operations";
import { useBackendAddress } from "@/lib/api/react/backend-address";
import { useApi } from "@/lib/api/react/hooks";
import { useStepUpRun } from "@/lib/api/react/step-up";
import type { Answer } from "@/lib/api/shapes";
import { usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import { blankTab, privateLinkHref, type Asset } from "./media";

/**
 * Opens a private file through a link that lasts a few minutes.
 *
 * The tab is opened inside the click, blank, or a browser takes a window opened
 * after the request for a pop-up and blocks it; it is cut off from this page
 * and pointed at the file when the link comes. The link is asked for with one
 * request and nothing else: it is not cached, not put in a toast or a log, and
 * never written on the page. A refusal closes the tab and is said as the server
 * words it: a public file, or a file opened from the record it belongs to.
 */
export function OpenPrivately({
  asset,
  label,
}: {
  asset: Pick<Asset, "id">;
  /** Which file it opens, where there is more than one beside it. */
  label?: string;
}) {
  const api = useApi();
  const withStepUp = useStepUpRun();
  const backend = useBackendAddress();
  const { offered, reading } = usePage();
  const { words } = reading;
  const [failure, setFailure] = React.useState<string | null>(null);
  const [withheld, setWithheld] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  if (!offered(mintMediaPrivateLink)) return null;

  const open = async () => {
    setFailure(null);
    let tab = blankTab();
    let asked = false;
    setBusy(true);
    try {
      const link = await withStepUp(
        () =>
          api.request<Answer<"mintMediaPrivateLink">>({
            method: mintMediaPrivateLink.method,
            path: fillPath(mintMediaPrivateLink.path, { id: asset.id }),
            body: {},
          }),
        () => {
          // An empty tab in front of the panel would hide the question.
          tab?.close();
          asked = true;
        },
      );
      if (asked) tab = blankTab();
      const href = privateLinkHref(link.url, backend, window.location.origin);
      if (!tab || !href) {
        tab?.close();
        setFailure(words(tab ? "private-unopenable" : "private-blocked"));
        return;
      }
      tab.location.replace(href);
    } catch (error) {
      tab?.close();
      setFailure(isAppError(error) ? error.message : words("private-unopenable"));
      // Refused for good, unlike one still being checked: there is nothing to press again.
      setWithheld(isAppError(error) && error.key === "media.private_link_withheld");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!withheld && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => void open()}
        >
          {label ?? words("private-open")}
        </Button>
      )}
      {failure && (
        <Alert
          variant="danger"
          title={words("private-refused")}
          message={failure}
          className="basis-full"
        />
      )}
    </>
  );
}
