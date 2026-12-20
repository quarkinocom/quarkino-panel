/**
 * One timeline, two products, three shapes.
 *
 * Quarkino has **two** audit surfaces that answer different questions —
 * `/admin/audit-logs/` says who did what and carries no values at all, while
 * `/admin/history/{type}/{id}` says what changed on one record and carries
 * `oldValue` / `newValue` per field.
 *
 * So this is the normalised shape both become, and the component above it
 * never learns which of them answered. Pure, and tested without rendering.
 */

/** Who did it. `null` where the server recorded no actor — a system job. */
export interface AuditActor {
  id: string;
  /**
   * The account's name, or its email local part. Documented as never empty,
   * and still rebuilt rather than trusted.
   */
  name: string;
  /**
   * The account was erased.
   *
   * The spec's own note is *"Clients localise their own wording from this"* —
   * so this is a flag, never a name to print. A tombstone spelled by the
   * server would arrive in one language and sit in a panel running in another.
   */
  deleted: boolean;
}

/** What the change was made through. `IMPERSONATED` is the one that matters. */
export type ActorKind = "admin" | "customer" | "system" | "impersonated";

/**
 * One field's before and after.
 *
 * `recorded` and `truncated` are not decoration. A change whose values were
 * not retained renders as an empty-to-empty diff if it is treated as an
 * ordinary one, and "changed from nothing to nothing" is a different claim
 * from "we did not keep it" — which is the claim `user-experience` says the
 * affected person will come asking about.
 */
export interface FieldChange {
  field: string;
  /** The server's label for the field, already localised. Falls back to `field`. */
  label: string;
  before: string | null;
  after: string | null;
  /** False where the server changed the field but did not keep the values. */
  recorded: boolean;
  /** True where the server cut the value short. */
  truncated: boolean;
}

export interface AuditEvent {
  id: string;
  /** ISO 8601. */
  at: string;
  /**
   * What happened, as the server named it — `product.updated`, `CREATE`.
   *
   * An identifier, so it is *looked up* in the translation layer and shown
   * verbatim only when no translation exists. A raw action key on screen is
   * better than a wrong sentence about it.
   */
  action: string;
  actor: AuditActor | null;
  actorKind: ActorKind;
  /**
   * Who was driving, where somebody was acting as somebody else.
   *
   * Rendered beside the actor rather than instead of them. A timeline that
   * shows only the impersonated account attributes to that person something
   * they did not do, which is the one thing an audit trail exists to prevent.
   */
  impersonator: AuditActor | null;
  /** What it happened to, where the record names one. */
  target?: { type: string; id: string; label?: string };
  /**
   * Why.
   *
   * **Neither backend has a field for this today** — not on the audit log, not
   * on the change record. It is here so a fork whose backend captures one gets
   * it rendered prominently, and so the base does not quietly imply it has
   * something it has not got.
   */
  reason?: string;
  /** Empty for an audit-log row, which carries no values at all. */
  changes: FieldChange[];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

const ACTOR_KINDS: Record<string, ActorKind> = {
  ADMIN: "admin",
  CUSTOMER: "customer",
  SYSTEM: "system",
  IMPERSONATED: "impersonated",
};

export function readActor(value: unknown, fallbackId?: unknown): AuditActor | null {
  const record = asRecord(value);
  if (!record) {
    // An id with no record still names somebody, and dropping it turns a
    // traceable action into an anonymous one.
    const id = asString(fallbackId);
    return id ? { id, name: id, deleted: false } : null;
  }
  const id = asString(record.id) ?? asString(fallbackId);
  if (!id) return null;
  return {
    id,
    name: asString(record.displayName) ?? asString(record.name) ?? id,
    deleted: record.deleted === true,
  };
}

export function readFieldChange(value: unknown): FieldChange | null {
  const record = asRecord(value);
  if (!record) return null;
  const field = asString(record.field) ?? asString(record.name);
  if (!field) return null;
  return {
    field,
    label: asString(record.label) ?? field,
    before: asNullableString(record.oldValue ?? record.before),
    after: asNullableString(record.newValue ?? record.after),
    // Recorded unless the server said otherwise: the other default claims we
    // lost values we in fact have.
    recorded: record.valuesRecorded !== false,
    truncated: record.truncated === true,
  };
}

/**
 * A row from `/admin/history/{targetType}/{targetId}`.
 *
 * The one surface with values, and therefore the only one a diff can come
 * from.
 */
export function readChangeRecord(value: unknown, targetType?: string): AuditEvent | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = asString(record.id);
  const at = asString(record.occurredAt) ?? asString(record.createdAt);
  const action = asString(record.operation) ?? asString(record.action);
  if (!id || !at || !action) return null;

  const rawChanges = Array.isArray(record.changes) ? record.changes : [];

  return {
    id,
    at,
    action,
    actor: readActor(record.actor, record.actorId),
    actorKind: ACTOR_KINDS[String(record.actorKind)] ?? "system",
    impersonator: readActor(record.impersonator, record.impersonatorId),
    target: targetType ? { type: targetType, id: asString(record.targetId) ?? "" } : undefined,
    reason: asString(record.reason),
    changes: rawChanges.map(readFieldChange).filter((c): c is FieldChange => !!c),
  };
}

/**
 * A row from `/admin/audit-logs/`.
 *
 * Carries no values, so `changes` is empty and the component renders the line
 * without a diff rather than an empty one.
 */
export function readAuditLog(value: unknown): AuditEvent | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = asString(record.id);
  const at = asString(record.createdAt) ?? asString(record.at) ?? asString(record.timestamp);
  const action = asString(record.action) ?? asString(record.event);
  if (!id || !at || !action) return null;

  const targetType = asString(record.targetType) ?? asString(record.entityType);
  const targetId = asString(record.targetId) ?? asString(record.entityId);

  return {
    id,
    at,
    action,
    actor: readActor(record.actor, record.actorId),
    actorKind: ACTOR_KINDS[String(record.actorKind)] ?? "admin",
    impersonator: readActor(record.impersonator, record.impersonatorId),
    target: targetType ? { type: targetType, id: targetId ?? "" } : undefined,
    reason: asString(record.reason),
    changes: [],
  };
}

/** Newest first, which is the order every one of these screens is read in. */
export function sortEvents(events: readonly AuditEvent[]): AuditEvent[] {
  return [...events].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}
