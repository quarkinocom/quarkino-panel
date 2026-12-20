"use client";

/**
 * What a fork writes to add its own field types — nothing in the base changes.
 *
 * The extension point has to be demonstrated rather than
 * asserted, and this is the demonstration: three types the base has never
 * heard of, registered from outside `src/lib/forms/`, rendering and validating
 * exactly like a type the base ships. A fork's version of this file lives
 * beside its own controls and is imported once at start-up.
 *
 * The controls read their accessibility association from `useFormField()`
 * rather than being handed one. That is the whole reason `FormField` owns it:
 * a control cannot forget wiring it never writes.
 */

import * as React from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  getField,
  registerField,
  type FieldControlProps,
  type FieldRegistryEntry,
} from "@/lib/forms/registry";

function DemoText({ value, onChange, onBlur, disabled }: FieldControlProps<string>) {
  return (
    <Input
      value={value ?? ""}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
    />
  );
}

function DemoTextarea({ value, onChange, onBlur, disabled }: FieldControlProps<string>) {
  return (
    <Textarea
      value={value ?? ""}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
    />
  );
}

/**
 * No hand-wired association — `Checkbox` reads `useFormField()` itself, role
 * and all, the way `BooleanField` trusts `Switch` to. This control used to
 * spread a bare `useFormField()` result over it anyway, and the spread landed
 * *after* the checkbox's own, overriding a role-aware association with a
 * role-less one. The header above is the rule; this is what following
 * it looks like.
 */
function DemoBoolean({ value, onChange, onBlur, disabled }: FieldControlProps<boolean>) {
  return (
    <Checkbox
      checked={Boolean(value)}
      disabled={disabled}
      onCheckedChange={(checked) => onChange(checked === true)}
      onBlur={onBlur}
    />
  );
}

/**
 * Registered once, guarded.
 *
 * A fork does not need the guard — it registers at start-up and that is that.
 * The catalogue does, because a hot reload re-runs this module and a second
 * registration is refused by design: two entries for one type means import
 * order decides which control renders.
 */
let demoRegistered = false;

export function registerDemoFields() {
  // Same reasoning as `registerBasicFields`: the flag resets on a hot reload
  // and the registry does not, so the second pass replaces rather than skips.
  if (demoRegistered) return;
  demoRegistered = true;
  const replace = getField("DEMO_TEXT") !== undefined;
  const put = <T,>(type: string, entry: FieldRegistryEntry<T>) =>
    registerField<T>(type, entry, { replace });

  put<string>("DEMO_TEXT", {
    control: DemoText,
    empty: () => "",
    parse: (raw) => (typeof raw === "string" ? raw : ""),
  });

  put<string>("DEMO_TEXTAREA", {
    control: DemoTextarea,
    empty: () => "",
    parse: (raw) => (typeof raw === "string" ? raw : ""),
  });

  put<boolean>("DEMO_BOOLEAN", {
    control: DemoBoolean,
    empty: () => false,
    parse: (raw) => raw === true,
    // `false` is an answer, not an absence. The default emptiness check would
    // report a deliberately unticked required box as missing.
    isEmpty: (value) => value === undefined || value === null,
  });

  /**
   * A container, so the renderer recurses. It carries no control at all — the
   * registry's own type makes that mutually exclusive, so a group cannot be
   * given a control that would never render.
   */
  put("DEMO_GROUP", {
    container: true,
    isEmpty: (value) => value === undefined || value === null,
  });
}
