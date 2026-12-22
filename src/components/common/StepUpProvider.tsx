"use client";

import * as React from "react";

import {
  StepUpGateProvider,
  type StepUpAdapter,
  type StepUpFactor,
  type StepUpReason,
} from "@/lib/api/react/step-up";

/**
 * The dialog, in a chunk of its own. Every admin route mounts this
 * provider and the base mounts it with no adapter, so a static import would
 * put a dialog, a password field and a form on every route for a feature that
 * is off — measured, 3.0 KB each. `React.lazy` at module scope is
 * `SortableList`'s boundary: nothing renders it until an action has asked, so
 * there is nothing on screen for the fallback to hide.
 */
const StepUpDialog = React.lazy(() =>
  import("@/components/ui/step-up").then((module) => ({ default: module.StepUpDialog })),
);

/**
 * Mounted once in the shell with the fork's adapter, so any
 * mutation the backend asks a fresh factor of can ask. With `null` it is only
 * its children, for a backend that has no step-up.
 */
export function StepUpProvider({
  adapter,
  children,
}: {
  adapter: StepUpAdapter | null;
  children: React.ReactNode;
}) {
  if (!adapter) return children;
  return <StepUpGate adapter={adapter}>{children}</StepUpGate>;
}

interface StepUpRequest {
  id: number;
  reason: StepUpReason;
  factor: StepUpFactor;
  open: boolean;
}

function StepUpGate({ adapter, children }: { adapter: StepUpAdapter; children: React.ReactNode }) {
  // `null` until the first ask, so the dialog's chunk is not asked for until then.
  const [request, setRequest] = React.useState<StepUpRequest | null>(null);
  const sequence = React.useRef(0);
  /**
   * Every action waiting on the dialog. Two protected actions can ask while it
   * is open — a double submit, a bulk run — and one grant answers both, where a
   * second dialog would ask the operator the same question twice. Kept outside
   * state so an answer reaches all of them at once.
   */
  const waiting = React.useRef<((granted: boolean) => void)[]>([]);

  const answer = React.useCallback((granted: boolean) => {
    for (const resolve of waiting.current.splice(0)) resolve(granted);
  }, []);

  const ask = React.useCallback(
    (reason: StepUpReason) =>
      new Promise<boolean>((resolve) => {
        waiting.current.push(resolve);
        if (waiting.current.length > 1) return;
        sequence.current += 1;
        const { factor } = adapter;
        setRequest({
          id: sequence.current,
          reason,
          factor: typeof factor === "function" ? factor() : factor,
          open: true,
        });
      }),
    [adapter],
  );

  // A gate that goes away answers *no* to whatever it was asked: an action left
  // waiting would stay pending for ever, and so would everything drawn from it.
  React.useEffect(() => () => answer(false), [answer]);

  const gate = React.useMemo(() => ({ adapter, ask }), [adapter, ask]);

  return (
    <StepUpGateProvider value={gate}>
      {children}
      {request && (
        <React.Suspense fallback={null}>
          <StepUpDialog
            // A fresh dialog for every ask: nothing typed for one survives into
            // the next. Kept mounted once closed, so it can animate out.
            key={request.id}
            open={request.open}
            reason={request.reason}
            factor={request.factor}
            exchange={adapter.exchange}
            passkey={adapter.passkey}
            onDone={(granted) => {
              setRequest((current) => current && { ...current, open: false });
              answer(granted);
            }}
          />
        </React.Suspense>
      )}
    </StepUpGateProvider>
  );
}
