"use client";

import { KeyRound, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Modal, ModalBody, ModalFooter, ModalHeader, ModalMedallion } from "@/components/ui/modal";
import { PasswordInput } from "@/components/ui/password-input";
import { isAppError } from "@/lib/api/app-error";
import {
  type StepUpAdapter,
  type StepUpFactor,
  type StepUpOutcome,
  type StepUpPasskey,
  type StepUpReason,
} from "@/lib/api/react/step-up";

export interface StepUpDialogProps {
  open: boolean;
  reason: StepUpReason;
  factor: StepUpFactor;
  /** Trade the factor for a grant; the adapter's `exchange`. */
  exchange: StepUpAdapter["exchange"];
  /** Offered beside the typed factor where the adapter has one. */
  passkey?: StepUpPasskey;
  /** `true` once a grant is held, `false` when the operator cancels. */
  onDone: (granted: boolean) => void;
}

/**
 * *Are you you?* — asked over the action that needs it.
 *
 * Not `ConfirmDialog`, which asks *are you sure*: a wrong answer here is a
 * retry, with the server's own words, the attempts it says are left and a
 * countdown when it says to wait, never a toast and never a cancel. And it
 * opens **over** the form that asked, which stays mounted beneath it, so what
 * the operator typed, where they had scrolled and the control they pressed are
 * all where they left them; focus goes back to that control when it closes.
 *
 * The factor lives in this dialog's state and nowhere else: no URL, no storage,
 * no log. Each time the dialog is asked it starts empty.
 */
export function StepUpDialog({
  open,
  reason,
  factor,
  exchange,
  passkey,
  onDone,
}: StepUpDialogProps) {
  const [value, setValue] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const tCommon = useTranslations("common");
  const [problem, setProblem] = React.useState<StepUpProblem | null>(null);
  const [missing, setMissing] = React.useState(false);
  const [retryAt, setRetryAt] = React.useState<number | null>(null);
  const [now, setNow] = React.useState(() => Date.now());
  // Starts as what the adapter expects, and changes when the server asks for
  // the other one.
  const [asked, setAsked] = React.useState(factor);
  // Read once: whether this browser and this operator can answer with a passkey.
  const [offerPasskey] = React.useState(() => passkey?.offered() ?? false);
  const inFlight = React.useRef<AbortController | null>(null);

  // One tick a second while the server's wait runs, and none otherwise.
  React.useEffect(() => {
    if (retryAt === null) return;
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= retryAt) setRetryAt(null);
    }, 1000);
    return () => clearInterval(timer);
  }, [retryAt]);

  React.useEffect(() => () => inFlight.current?.abort(), []);

  const wait = retryAt === null ? 0 : Math.max(0, Math.ceil((retryAt - now) / 1000));

  const finish = (granted: boolean) => {
    inFlight.current?.abort();
    onDone(granted);
  };

  const attempt = async (proof: { password?: string; code?: string } | "passkey") => {
    setMissing(false);
    setPending(true);
    const controller = new AbortController();
    inFlight.current = controller;
    let outcome: StepUpOutcome | null = null;
    let failure: string | null = null;
    try {
      if (proof === "passkey") {
        outcome = await passkey!.prove(controller.signal);
        // The operator closed the browser's prompt: back to the choice, unsaid.
        if (outcome === null) {
          if (!controller.signal.aborted) setPending(false);
          return;
        }
      } else {
        outcome = await exchange(proof, controller.signal);
      }
    } catch (error) {
      // Not a refusal: the exchange never got an answer. Said as what it is,
      // and the operator's factor stays in the box to send again.
      failure = isAppError(error) && error.message ? error.message : tCommon("backend-unavailable");
    }
    if (controller.signal.aborted) return;
    setPending(false);
    if (outcome?.granted) {
      finish(true);
      return;
    }
    if (!outcome) {
      setProblem({ kind: "failed", message: failure ?? "" });
      return;
    }
    // A refused factor is cleared: it was wrong, and leaving it invites the
    // same wrong answer again.
    setValue("");
    if (outcome.factor && outcome.factor !== asked) {
      // Not a wrong answer but the wrong question: ask the right one, plainly.
      setAsked(outcome.factor);
      setProblem(null);
      return;
    }
    setProblem({
      kind: "refused",
      message: outcome.error.message,
      attemptsLeft: outcome.attemptsLeft,
    });
    const seconds = outcome.error.retryAfterSeconds;
    if (seconds !== undefined && seconds > 0) {
      const at = Date.now();
      setNow(at);
      setRetryAt(at + seconds * 1000);
    }
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // The dialog's own form, inside a portal: a submit here must not reach the
    // form beneath it, which React would otherwise bubble it to.
    event.stopPropagation();
    if (value === "") {
      setMissing(true);
      return;
    }
    if (pending || wait > 0) return;
    void attempt(asked === "password" ? { password: value } : { code: value });
  };

  return (
    <StepUpDialogView
      open={open}
      reason={reason}
      factor={asked}
      value={value}
      onValueChange={setValue}
      pending={pending}
      problem={missing ? { kind: "missing" } : problem}
      wait={wait}
      onSubmit={submit}
      onCancel={() => finish(false)}
      onPasskey={
        offerPasskey
          ? () => {
              if (!pending && wait === 0) void attempt("passkey");
            }
          : undefined
      }
    />
  );
}

/** What is wrong with the last attempt, if anything. */
export type StepUpProblem =
  | { kind: "missing" }
  | { kind: "refused"; message: string; attemptsLeft?: number }
  | { kind: "failed"; message: string };

export interface StepUpDialogViewProps {
  open: boolean;
  reason: StepUpReason;
  factor: StepUpFactor;
  value: string;
  onValueChange: (value: string) => void;
  pending: boolean;
  problem: StepUpProblem | null;
  /** Seconds left of the server's wait; the confirm button counts them down. */
  wait: number;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  /** Drawn as a second way to answer, where a passkey is offered. */
  onPasskey?: () => void;
}

/**
 * What `StepUpDialog` draws, with no exchange of its own — so the catalogue can
 * show a refusal and its countdown without a server, and a test can hold each
 * of them without a clock. `SecretRevealView`'s split, one dialog over.
 */
export function StepUpDialogView({
  open,
  reason,
  factor,
  value,
  onValueChange,
  pending,
  problem,
  wait,
  onSubmit,
  onCancel,
  onPasskey,
}: StepUpDialogViewProps) {
  const t = useTranslations("ui.step-up");
  const error =
    problem?.kind === "missing"
      ? t(factor === "password" ? "password-required" : "code-required")
      : problem?.kind === "refused"
        ? problem.attemptsLeft !== undefined
          ? `${problem.message || t("refused")} ${t("attempts-left", { count: problem.attemptsLeft })}`
          : problem.message || t("refused")
        : problem?.kind === "failed"
          ? problem.message
          : undefined;

  return (
    <Modal isOpen={open} onClose={onCancel} layout="sections">
      <form onSubmit={onSubmit} noValidate className="contents">
        <ModalHeader
          medallion={
            <ModalMedallion tone="primary">
              <ShieldCheck aria-hidden="true" />
            </ModalMedallion>
          }
          title={t("title")}
          description={t(reason === "expired" ? "expired" : "required")}
        />
        <ModalBody>
          <FormField label={t(factor === "password" ? "password" : "code")} error={error} required>
            {factor === "password" ? (
              <PasswordInput
                value={value}
                onChange={(event) => onValueChange(event.target.value)}
                autoComplete="current-password"
                autoFocus
              />
            ) : (
              <Input
                value={value}
                onChange={(event) => onValueChange(event.target.value.trim())}
                autoComplete="one-time-code"
                spellCheck={false}
                dir="ltr"
                autoFocus
              />
            )}
          </FormField>
          {onPasskey && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3 w-full"
              onClick={onPasskey}
              disabled={pending || wait > 0}
            >
              <KeyRound aria-hidden="true" />
              {t("passkey")}
            </Button>
          )}
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="outline" size="sm" onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button type="submit" size="sm" loading={pending} disabled={wait > 0}>
            {wait > 0 ? t("wait", { seconds: wait }) : t("confirm")}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
