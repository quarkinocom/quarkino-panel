"use client";

import dynamic from "next/dynamic";

import { drawn } from "@/lib/pages/drawn";

/**
 * The credentials dialog, loaded when it opens: it brings the page's field
 * registry, which a list or a record page has no other use for.
 */
export const CredentialsDialog = dynamic(() =>
  import("./CredentialsDialog").then((module) => module.CredentialsDialog),
);

/** What a method lacks and what to register first, drawn on its overview only. */
export const GatewaySetup = drawn(
  dynamic(() => import("./GatewaySetup").then((module) => module.GatewaySetup)),
);

/** What a method holds for its gateway, drawn on the credentials tab only. */
export const GatewaySummary = drawn(
  dynamic(() => import("./GatewaySummary").then((module) => module.GatewaySummary)),
);
