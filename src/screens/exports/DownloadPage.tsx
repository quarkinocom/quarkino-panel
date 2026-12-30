"use client";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { isAppError, type AppError } from "@/lib/api/app-error";
import { isFileAnswer } from "@/lib/api/file-answer";
import { downloadExport } from "@/lib/api/generated/quarkino-operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import { usePage } from "@/lib/pages/PageProvider";

/** What became of the file the address names. */
type Standing =
  { was: "asking" } | { was: "saved"; name: string } | { was: "refused"; error: AppError };

const REFUSED = "transfer.download_refused";
const EXPIRED = "transfer.download_expired";

/**
 * Where the mail of a scheduled report leads. The file is asked for once by the
 * page itself, as the person who followed the link, and again only when they
 * press: every collection is written to the audit log.
 */
export function DownloadPage() {
  const { params, perform, reading, tools, viewHref } = usePage();
  const { words } = reading;
  const { session } = useSession();
  const [standing, setStanding] = React.useState<Standing>({ was: "asking" });
  const token = params.token ?? "";

  const collect = async () => {
    setStanding({ was: "asking" });
    try {
      const answer = await perform(downloadExport, { params: { token } });
      setStanding({ was: "saved", name: isFileAnswer(answer) ? answer.name : "" });
    } catch (error) {
      if (!isAppError(error)) throw error;
      setStanding({ was: "refused", error });
    }
  };

  const asked = React.useRef<string | null>(null);
  const start = React.useEffectEvent(() => void collect());
  React.useEffect(() => {
    // Development runs an effect twice, and one link is one collection.
    if (asked.current === token) return;
    asked.current = token;
    start();
  }, [token]);

  const again = (label: string) => (
    <Button type="button" onClick={() => void collect()}>
      {words(label)}
    </Button>
  );
  const jobs = (
    <Button asChild variant="outline">
      <Link href={viewHref("jobs")}>{words("dl-jobs")}</Link>
    </Button>
  );

  if (standing.was === "asking") {
    return (
      <div role="status">
        <EmptyState
          title={words("dl-getting")}
          description={words("dl-getting-body")}
          action={null}
        />
      </div>
    );
  }
  if (standing.was === "saved") {
    return (
      <EmptyState
        title={words("dl-done")}
        description={
          <>
            {standing.name && <bdi className="block font-medium">{standing.name}</bdi>}
            {words("dl-done-body")}
          </>
        }
        action={
          <div className="flex flex-wrap justify-center gap-2">
            {again("dl-again")}
            {jobs}
          </div>
        }
      />
    );
  }
  const { error } = standing;
  if (error.key === REFUSED) {
    return (
      <EmptyState
        title={error.message}
        description={
          <>
            {words("dl-refused-body")}
            {session?.email && (
              <span className="mt-2 block">{words("dl-signed-in", { email: session.email })}</span>
            )}
          </>
        }
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button type="button" onClick={() => tools.signOut()}>
              {words("dl-other")}
            </Button>
            {jobs}
          </div>
        }
      />
    );
  }
  if (error.key === EXPIRED) {
    return (
      <EmptyState
        title={words("dl-expired")}
        description={error.message}
        action={
          <Button asChild>
            <Link href="/data/reports">{words("dl-reports")}</Link>
          </Button>
        }
      />
    );
  }
  return (
    <EmptyState
      title={words("dl-not-recorded")}
      description={error.message}
      action={again("dl-retry")}
    />
  );
}
