"use client";

import { Copy, Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { isAppError } from "@/lib/api/app-error";
import { cn } from "@/lib/cn";

export type RevealState =
  | { kind: "hidden" }
  | { kind: "loading" }
  | { kind: "shown"; value: string }
  | { kind: "refused" }
  | { kind: "failed" };

export interface SecretRevealProps {
  /**
   * Ask the server for the value. A second request, usually permission-gated
   * and usually an audit event there, so it is made only when the operator
   * asks and is cancelled if they leave first. Rejects with an `AppError`.
   */
  reveal: (signal: AbortSignal) => Promise<string>;
  /** What the value is — "Connection password" — for the controls' names. */
  label: string;
  className?: string;
}

/**
 * A stored secret the server will show on request: a database's connection
 * credentials, a channel's config.
 *
 * **Revealing is an action, not a `type` attribute.** The value is not in the
 * browser until it is asked for; asking is a request with a loading state, a
 * failure state, and a refusal that is the server's answer on its merits — a
 * 403 is drawn as *you are not allowed to see this*, with no retry, rather than
 * thrown at the screen.
 *
 * **It is kept where nothing persists it**: not in a URL, a `title` or an
 * `aria-label`, and gone when the component is — hiding it or leaving the page
 * drops it from memory rather than masking it. The masked form is what a
 * visual baseline records, because the revealed one is only ever reached by
 * pressing the button.
 */
export function SecretReveal({ reveal, label, className }: SecretRevealProps) {
  const [state, setState] = React.useState<RevealState>({ kind: "hidden" });
  const inFlight = React.useRef<AbortController | null>(null);

  React.useEffect(() => () => inFlight.current?.abort(), []);

  const ask = async () => {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    setState({ kind: "loading" });
    try {
      const value = await reveal(controller.signal);
      if (!controller.signal.aborted) setState({ kind: "shown", value });
    } catch (error) {
      if (controller.signal.aborted) return;
      setState({ kind: isAppError(error) && error.status === 403 ? "refused" : "failed" });
    }
  };

  const hide = () => {
    inFlight.current?.abort();
    setState({ kind: "hidden" });
  };

  return (
    <SecretRevealView
      state={state}
      label={label}
      onReveal={() => void ask()}
      onHide={hide}
      className={className}
    />
  );
}

/**
 * What `SecretReveal` draws for each of its states, with no request of its own —
 * so the catalogue can show the loading and refused states without a server,
 * and a test can hold each of them without a clock.
 */
export function SecretRevealView({
  state,
  label,
  onReveal,
  onHide,
  className,
}: {
  state: RevealState;
  label: string;
  onReveal: () => void;
  onHide: () => void;
  className?: string;
}) {
  const t = useTranslations("ui.secret");
  return (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-2", className)}>
      {state.kind === "shown" ? (
        <code
          // A secret is a Latin run whatever the page's direction, and it must
          // not reorder around a Persian label.
          dir="ltr"
          translate="no"
          className="bg-surface-sunken text-theme-sm text-foreground rounded-mark min-w-0 px-2 py-1 font-mono wrap-anywhere"
        >
          {state.value}
        </code>
      ) : (
        <span className="text-foreground-muted font-mono" aria-hidden="true">
          ••••••••••••
        </span>
      )}
      {state.kind !== "shown" && <span className="sr-only">{t("hidden", { label })}</span>}

      {state.kind === "shown" ? (
        <>
          <CopyButton
            value={state.value}
            size="icon"
            variant="ghost"
            aria-label={t("copy", { label })}
            copiedLabel={t("copied")}
          >
            <Copy aria-hidden="true" className="size-4" />
          </CopyButton>
          <Button type="button" variant="ghost" size="sm" onClick={onHide}>
            <EyeOff aria-hidden="true" className="size-4" />
            {t("hide")}
          </Button>
        </>
      ) : state.kind === "refused" ? (
        <span role="status" className="text-theme-sm text-foreground-muted">
          {t("refused")}
        </span>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={state.kind === "loading"}
          onClick={onReveal}
          aria-label={t("reveal-named", { label })}
        >
          <Eye aria-hidden="true" className="size-4" />
          {state.kind === "failed" ? t("retry") : t("reveal")}
        </Button>
      )}
      {state.kind === "failed" && (
        <span role="status" className="text-theme-sm text-danger-strong">
          {t("failed")}
        </span>
      )}
    </div>
  );
}
