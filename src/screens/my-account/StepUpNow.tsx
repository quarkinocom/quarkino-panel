"use client";
import * as React from "react";

import { useToast } from "@/components/ui/toast";
import { useStepUpGate } from "@/lib/api/react/step-up";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** Opens the panel's own step-up dialog, which keeps the proof on its server. */
export function StepUpNow({ onClose }: CustomDialogProps) {
  const { t } = usePage();
  const gate = useStepUpGate();
  const toast = useToast();
  const asked = React.useRef(false);

  React.useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void (gate?.ask("required") ?? Promise.resolve(false)).then((granted) => {
      if (granted) toast({ title: t("dialogs.stepUp.toast"), variant: "success" });
      onClose();
    });
  }, [gate, onClose, t, toast]);

  return null;
}
