"use client";

import dynamic from "next/dynamic";

import { SkeletonText } from "@/components/ui/skeleton";

/**
 * The screen's three forms, loaded when one is drawn.
 *
 * Each registers the page's whole field registry and draws a `SchemaForm`.
 * Imported statically, all of it was in the first load of every route of the
 * screen, the deliveries and the events lists included.
 * `lib/pages/lazy-page-form.tsx` does the same for the engine's own forms.
 */
const loading = () => <SkeletonText lines={6} />;

export const NewChannel = dynamic(
  () => import("./channel-pages").then((module) => module.NewChannel),
  { loading },
);

export const EditChannel = dynamic(
  () => import("./channel-pages").then((module) => module.EditChannel),
  { loading },
);

export const Template = dynamic(() => import("./Template").then((module) => module.Template), {
  loading,
});

/**
 * The screen's dialogs, each loaded when it opens. A dialog is drawn only
 * while it is open, so none of them belongs in a route's first load.
 */
export const BindPatternDialog = dynamic(() =>
  import("./BindPatternDialog").then((module) => module.BindPatternDialog),
);
export const DeliveryDialog = dynamic(() =>
  import("./DeliveryDialog").then((module) => module.DeliveryDialog),
);
export const OrderDialog = dynamic(() =>
  import("./OrderDialog").then((module) => module.OrderDialog),
);
export const PreviewDialog = dynamic(() =>
  import("./PreviewDialog").then((module) => module.PreviewDialog),
);
export const VerifyDialog = dynamic(() =>
  import("./trial-dialogs").then((module) => module.VerifyDialog),
);
export const TestDialog = dynamic(() =>
  import("./trial-dialogs").then((module) => module.TestDialog),
);
export const EventTestDialog = dynamic(() =>
  import("./trial-dialogs").then((module) => module.EventTestDialog),
);
export const TestSendDialog = dynamic(() =>
  import("./trial-dialogs").then((module) => module.TestSendDialog),
);
export const DeleteChannelDialog = dynamic(() =>
  import("./typed-dialogs").then((module) => module.DeleteChannelDialog),
);
export const ResetDialog = dynamic(() =>
  import("./typed-dialogs").then((module) => module.ResetDialog),
);
export const RouteTestDialog = dynamic(() =>
  import("./trial-dialogs").then((module) => module.RouteTestDialog),
);
export const RecheckDialog = dynamic(() =>
  import("./RecheckDialog").then((module) => module.RecheckDialog),
);
export const ProvidersDialog = dynamic(() =>
  import("./ProvidersDialog").then((module) => module.ProvidersDialog),
);
export const BotWebhookDialog = dynamic(() =>
  import("./bot-dialogs").then((module) => module.BotWebhookDialog),
);
export const BotUpdateDialog = dynamic(() =>
  import("./bot-dialogs").then((module) => module.BotUpdateDialog),
);

/** A record block's slot takes a function component, which `dynamic` alone is not. */
function drawn<P extends object>(Loaded: React.ComponentType<P>) {
  return function Drawn(props: P) {
    return <Loaded {...props} />;
  };
}

/** The parts of a page only one address draws, so a form beside them does not carry them. */
export const BoundPatterns = drawn(
  dynamic(() => import("./bound-patterns").then((module) => module.BoundPatterns), { loading }),
);
export const MissingPatterns = drawn(
  dynamic(() => import("./bound-patterns").then((module) => module.MissingPatterns), { loading }),
);
export const Routes = drawn(
  dynamic(() => import("./Routes").then((module) => module.Routes), { loading }),
);
export const Variables = drawn(
  dynamic(() => import("./Variables").then((module) => module.Variables), { loading }),
);
export const Events = dynamic(() => import("./Events").then((module) => module.Events), {
  loading,
});
export const Bots = dynamic(() => import("./Bots").then((module) => module.Bots), { loading });
