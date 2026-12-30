"use client";

import dynamic from "next/dynamic";
import type * as React from "react";

/**
 * The credentials dialog, loaded when it opens: it brings the page's field
 * registry, which a list or a record page has no other use for.
 */
export const CredentialsDialog = dynamic(() =>
  import("./CredentialsDialog").then((module) => module.CredentialsDialog),
);

/** A record block's slot takes a function component, which `dynamic` alone is not. */
function drawn<P extends object>(Loaded: React.ComponentType<P>) {
  return function Drawn(props: P) {
    return <Loaded {...props} />;
  };
}

/** What a method lacks and what to register first, drawn on its overview only. */
export const GatewaySetup = drawn(
  dynamic(() => import("./GatewaySetup").then((module) => module.GatewaySetup)),
);

/** What a method holds for its gateway, drawn on the credentials tab only. */
export const GatewaySummary = drawn(
  dynamic(() => import("./GatewaySummary").then((module) => module.GatewaySummary)),
);
