"use client";
import * as React from "react";

import type { PasswordChangeFormProps } from "@/components/session/PasswordChangeForm";
import { useSession } from "@/lib/api/react/SessionProvider";

/** In a chunk of its own: most operators never see it. */
const PasswordChangeForm = React.lazy(() => import("@/components/session/PasswordChangeForm"));

/**
 * The shell, or the one form an operator on a first password may use.
 *
 * The backend refuses such an operator everything else, so a shell drawn for
 * them is a page of failures. It is a gate on the session rather than a route
 * to be sent to: whichever way they signed in, and whichever address they
 * open, the answer is the same.
 */
export function PasswordChangeGate({
  onChangePassword,
  minLength,
  children,
}: {
  onChangePassword: PasswordChangeFormProps["onChangePassword"];
  minLength?: number;
  children: React.ReactNode;
}) {
  const { session, signOut } = useSession();
  if (!session?.passwordChangeRequired) return children;
  return (
    <React.Suspense fallback={null}>
      <PasswordChangeForm
        onChangePassword={onChangePassword}
        minLength={minLength}
        // A full load: the server reads the session again, and every answer
        // refused before this is asked for afresh.
        onDone={() => window.location.reload()}
        onSignOut={() => void signOut()}
      />
    </React.Suspense>
  );
}
