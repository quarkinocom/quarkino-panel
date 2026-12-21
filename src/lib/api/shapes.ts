/**
 * The contract's shapes, by operation.
 *
 * A screen's binding says which response field a column reads, and this is what
 * makes that a checked claim: a field the backend renames or drops fails
 * typecheck in the binding that reads it. Only `src/screens/` may import this
 * (`scripts/check-api-boundary.mjs`); a component takes what it draws as props.
 */
import type { operations } from "./generated/quarkino.ts";

type Json<T> = T extends { content: { "application/json": infer Body } } ? Body : never;

type Responses<Id extends keyof operations> = operations[Id] extends { responses: infer R }
  ? R
  : never;

/** What the operation answers when it works. */
export type Answer<Id extends keyof operations> = {
  [Status in keyof Responses<Id>]: Status extends 200 | 201 | 202
    ? Json<Responses<Id>[Status]>
    : never;
}[keyof Responses<Id>];

/** What it is sent. */
export type Body<Id extends keyof operations> = operations[Id] extends { requestBody?: infer B }
  ? Json<NonNullable<B>>
  : never;

/** One row of what a list operation answers under `Key`. */
export type Row<Id extends keyof operations, Key extends keyof Answer<Id>> =
  NonNullable<Answer<Id>[Key]> extends readonly (infer Item)[] ? Item : never;

type NotificationGroup = Answer<"listMyNotificationPreferences">["groups"][number];
type NotificationChannel = NotificationGroup["channels"][number];

/**
 * What `updateMyNotificationPreferences` is sent. The contract asks for "at
 * least one of these two" in a way the generator can only write as `unknown`,
 * so its parts are taken from what the read answers.
 */
export interface NotificationChanges {
  preferences?: {
    groupKey: NotificationGroup["key"];
    channelKind: NotificationChannel["channelKind"];
    enabled?: boolean;
    cadence?: NonNullable<NotificationChannel["cadence"]>;
  }[];
  tracking?: { enabled: boolean };
}
