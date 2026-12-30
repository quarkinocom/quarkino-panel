import {
  cancelStorageMigration,
  clearStorageMigrationSource,
  createStorageLocation,
  deleteStorageLocation,
  getStorageMigration,
  getStorageStatus,
  listStorageLocations,
  listStorageMigrations,
  setStorageFallbackLocation,
  setStorageMirrorLocation,
  setStoragePrivateLocation,
  startStorageMigration,
  testStorageLocation,
  updateStorageLocation,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body } from "../shapes.ts";
import { cursored } from "./screen-cursor.ts";
import { ok, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Status = Answer<"getStorageStatus">;
type Place = Status["locations"][number];
type Location = Answer<"listStorageLocations">["locations"][number];
type Migration = Answer<"getStorageMigration">["migration"];

const NONE = {
  assets: 0,
  upload_grants: 0,
  transfer_jobs: 0,
  data_export_requests: 0,
  legal_document_renders: 0,
};

const migration = (id: string, overrides: Partial<Migration>): Migration => ({
  id,
  source: "local",
  target: "s3",
  dryRun: false,
  activate: false,
  activated: null,
  status: "COMPLETED",
  cancelRequested: false,
  rowsTotal: 0,
  rowsMoved: 0,
  rowsSkipped: 0,
  rowsFailed: 0,
  objectsCopied: 0,
  bytesCopied: "0",
  tables: {},
  lastError: null,
  startedById: "usr_amir",
  createdAt: "2026-12-20T09:00:00.000Z",
  startedAt: "2026-12-20T09:00:02.000Z",
  finishedAt: "2026-12-20T09:41:00.000Z",
  sourceDeleteRequestedAt: null,
  sourceDeletedAt: null,
  sourceObjectsDeleted: 0,
  ...overrides,
});

/** How many objects of each kind the moving migration copies on each ask. */
const STEP = 600;

/**
 * Where files are stored on an instance that moved off the disk last week:
 * the environment's bucket is active, the disk still holds the copies, a
 * private archive bucket is set up in the panel and a CDN bucket is public and
 * not answering.
 */
export function storageAnswers(): FixtureAnswer[] {
  let places: Place[] = [
    {
      name: "s3",
      source: "environment",
      kind: "s3",
      isPublic: false,
      configured: true,
      uploadPolicies: [],
      reachable: true,
      objects: {
        ...NONE,
        assets: 1240,
        upload_grants: 3,
        transfer_jobs: 18,
        data_export_requests: 2,
        legal_document_renders: 96,
      },
    },
    {
      name: "local",
      source: "environment",
      kind: "disk",
      isPublic: false,
      configured: true,
      uploadPolicies: [],
      reachable: true,
      objects: NONE,
    },
    {
      name: "archive",
      source: "panel",
      kind: "s3",
      isPublic: false,
      configured: true,
      uploadPolicies: [],
      reachable: true,
      objects: NONE,
    },
    {
      name: "cdn",
      source: "panel",
      kind: "s3",
      isPublic: true,
      configured: true,
      uploadPolicies: [],
      reachable: false,
      objects: { ...NONE, assets: 12 },
    },
    // Only rows still name it: its settings are not on the server any more.
    {
      name: "cdn_2025",
      source: "environment",
      kind: "s3",
      isPublic: false,
      configured: false,
      uploadPolicies: [],
      reachable: false,
      objects: { ...NONE, assets: 12 },
    },
  ];
  let formerMirrors = ["old_mirror"];
  let locations: Location[] = [
    {
      name: "archive",
      endpoint: "https://s3.archive.example",
      region: "auto",
      bucket: "quarkino-archive",
      forcePathStyle: true,
      publicBaseUrl: "",
      uploadUrl: null,
      isPublicBucket: false,
      credentialsSet: true,
      credentialsFingerprint: "a1b2c3d4",
      revision: 2,
      createdAt: "2026-12-01T08:00:00.000Z",
      updatedAt: "2026-12-10T08:00:00.000Z",
    },
    {
      name: "cdn",
      endpoint: "https://s3.cdn.example",
      region: "eu-west-1",
      bucket: "quarkino-public",
      forcePathStyle: false,
      publicBaseUrl: "https://cdn.example",
      uploadUrl: "https://upload.cdn.example",
      isPublicBucket: true,
      credentialsSet: true,
      credentialsFingerprint: "e5f6a7b8",
      revision: 1,
      createdAt: "2026-12-02T08:00:00.000Z",
      updatedAt: "2026-12-02T08:00:00.000Z",
    },
  ];
  const pointers = {
    activeLocation: "s3",
    privateLocation: null as string | null,
    fallbackLocation: null as string | null,
    mirrorLocation: null as string | null,
  };
  let migrations: Migration[] = [
    migration("smg_count", {
      source: "s3",
      target: "archive",
      dryRun: true,
      rowsTotal: 1359,
      objectsCopied: 0,
      tables: {
        assets: { rows: 1240, private: 14 },
        upload_grants: { rows: 3, private: 0 },
        transfer_jobs: { rows: 18, private: 18 },
        data_export_requests: { rows: 2, private: 2 },
        legal_document_renders: { rows: 96, private: 96 },
      },
      createdAt: "2026-12-22T10:00:00.000Z",
      startedAt: "2026-12-22T10:00:01.000Z",
      finishedAt: "2026-12-22T10:00:04.000Z",
    }),
    migration("smg_disk", {
      activate: true,
      activated: {
        activeFrom: "local",
        activeTo: "s3",
        privateFrom: "local",
        privateTo: "s3",
        policiesRepointed: 0,
      },
      rowsTotal: 1359,
      rowsMoved: 1359,
      rowsSkipped: 4,
      objectsCopied: 3921,
      bytesCopied: "48318382080",
    }),
    // It switched first and failed in its last pass, so what it switched stands.
    migration("smg_switched", {
      source: "cdn_2025",
      target: "local",
      activate: true,
      activated: {
        activeFrom: "cdn_2025",
        activeTo: "local",
        privateFrom: "archive",
        privateTo: "archive",
        policiesRepointed: 2,
        fallbackOff: "local",
      },
      status: "FAILED",
      rowsTotal: 7200,
      rowsMoved: 7188,
      rowsFailed: 12,
      lastError: "AccessDenied (403): Access Denied",
      createdAt: "2026-12-14T09:00:00.000Z",
    }),
    migration("smg_first", {
      status: "CANCELLED",
      rowsTotal: 1290,
      rowsMoved: 210,
      objectsCopied: 640,
      bytesCopied: "7516192768",
      createdAt: "2026-12-12T09:00:00.000Z",
      startedAt: "2026-12-12T09:00:02.000Z",
      finishedAt: "2026-12-12T09:06:00.000Z",
    }),
  ];
  /** How often each migration has been asked about since it was started. */
  const asks = new Map<string, number>();

  const status = (): Status => ({
    ...pointers,
    privateLocation: pointers.privateLocation ?? pointers.activeLocation,
    privateLocationSet: pointers.privateLocation !== null,
    environmentLocation: "local",
    locations: places,
    formerMirrors,
    unrecorded: NONE,
    migration: migrations[0] ?? null,
  });
  const missing = () =>
    refuse(
      404,
      "NOT_FOUND",
      "storage.location_not_found",
      "No storage location of that name is configured.",
    );
  const migrationMissing = () =>
    refuse(404, "NOT_FOUND", "storage.migration_not_found", "No storage migration with that id.");
  const configured = (name: unknown) =>
    typeof name === "string" && places.some((place) => place.name === name);
  const publicOne = (name: unknown) =>
    places.some((place) => place.name === name && place.isPublic);
  const replace = (next: Migration) => {
    migrations = migrations.map((one) => (one.id === next.id ? next : one));
    return next;
  };

  /** A migration that is moving goes one step further each time it is asked about. */
  const advance = (found: Migration): Migration => {
    const asked = (asks.get(found.id) ?? 0) + 1;
    asks.set(found.id, asked);
    if (found.status === "QUEUED") {
      return replace({
        ...found,
        status: "RUNNING",
        startedAt: "2026-12-23T10:00:02.000Z",
        rowsMoved: Math.min(found.rowsTotal, STEP),
        objectsCopied: Math.min(found.rowsTotal, STEP) * 3,
        bytesCopied: "9007199254740993",
      });
    }
    if (found.status === "RUNNING" && found.cancelRequested) {
      return replace({ ...found, status: "CANCELLED", finishedAt: "2026-12-23T10:01:00.000Z" });
    }
    if (found.status === "RUNNING") {
      const activated = found.activate
        ? {
            activeFrom: pointers.activeLocation,
            activeTo: found.target,
            privateFrom: pointers.privateLocation,
            privateTo: pointers.privateLocation,
            policiesRepointed: 0,
          }
        : null;
      if (found.activate) pointers.activeLocation = found.target;
      // Every row now names the target; the copies stay at the source until cleared.
      const from = places.find(({ name }) => name === found.source)!;
      places = places.map((place) =>
        place.name === found.source
          ? { ...place, objects: NONE }
          : place.name === found.target
            ? {
                ...place,
                objects: Object.fromEntries(
                  Object.entries(place.objects).map(([kind, count]) => [
                    kind,
                    count + (from.objects[kind] ?? 0),
                  ]),
                ),
              }
            : place,
      );
      return replace({
        ...found,
        status: "COMPLETED",
        activated,
        rowsMoved: found.rowsTotal,
        objectsCopied: found.rowsTotal * 3,
        bytesCopied: "18014398509481986",
        finishedAt: "2026-12-23T10:02:00.000Z",
      });
    }
    if (found.sourceDeleteRequestedAt && !found.sourceDeletedAt) {
      return replace({
        ...found,
        sourceDeletedAt: "2026-12-23T10:10:00.000Z",
        sourceObjectsDeleted: found.objectsCopied,
      });
    }
    return found;
  };

  const point =
    (role: "fallbackLocation" | "mirrorLocation") =>
    ({ body }: { body: Readonly<Record<string, unknown>> }) => {
      const location = body.location as string | null;
      if (location !== null && !configured(location)) return missing();
      if (location === pointers.activeLocation) {
        return refuse(
          409,
          "CONFLICT",
          "storage.window_location_invalid",
          `“${location}” cannot be the ${role === "mirrorLocation" ? "mirror" : "fallback"} location: it is the active location.`,
        );
      }
      if (role === "mirrorLocation" && publicOne(location)) {
        return refuse(
          409,
          "CONFLICT",
          "storage.mirror_public",
          `“${location}” is publicly readable, so it cannot mirror private files.`,
        );
      }
      const before = pointers[role];
      if (role === "mirrorLocation" && before && before !== location) {
        formerMirrors = [...formerMirrors.filter((name) => name !== before), before];
      }
      pointers[role] = location;
      return ok(status());
    };

  return [
    [getStorageStatus, () => ok(status())],
    [listStorageLocations, () => ok({ locations })],
    [
      createStorageLocation,
      ({ body }) => {
        const asked = body as Body<"createStorageLocation">;
        if (configured(asked.name)) {
          return refuse(
            409,
            "CONFLICT",
            "storage.location_name_taken",
            `A storage location named “${asked.name}” is already configured in the panel.`,
          );
        }
        const made: Location = {
          name: asked.name,
          endpoint: asked.endpoint,
          region: asked.region ?? "auto",
          bucket: asked.bucket,
          forcePathStyle: asked.forcePathStyle ?? true,
          publicBaseUrl: asked.publicBaseUrl ?? "",
          uploadUrl: asked.uploadUrl ?? null,
          isPublicBucket: asked.isPublicBucket ?? false,
          credentialsSet: true,
          credentialsFingerprint: "c9d0e1f2",
          revision: 1,
          createdAt: "2026-12-23T09:00:00.000Z",
          updatedAt: "2026-12-23T09:00:00.000Z",
        };
        locations = [...locations, made];
        places = [
          ...places,
          {
            name: made.name,
            source: "panel",
            kind: "s3",
            isPublic: made.isPublicBucket,
            configured: true,
            uploadPolicies: [],
            reachable: true,
            objects: NONE,
          },
        ];
        return ok({ location: made }, 201);
      },
    ],
    [
      updateStorageLocation,
      ({ params, body }) => {
        const found = locations.find(({ name }) => name === params.name);
        if (!found) return missing();
        const asked = body as Body<"updateStorageLocation">;
        if (asked.revision !== found.revision) {
          return refuse(
            409,
            "CONFLICT",
            "common.changed_since_read",
            "Someone changed this since you read it.",
          );
        }
        const place = places.find(({ name }) => name === found.name)!;
        const moved = asked.endpoint !== undefined || asked.bucket !== undefined;
        if (moved && Object.values(place.objects).some((count) => count > 0)) {
          return refuse(
            409,
            "CONFLICT",
            "storage.location_holds_objects",
            `Files are stored at “${found.name}”, so its bucket and endpoint cannot change and it cannot be removed. Move the files with a storage migration first.`,
          );
        }
        const { revision, accessKeyId, secretAccessKey, ...changes } = asked;
        void secretAccessKey;
        const next: Location = {
          ...found,
          ...changes,
          uploadUrl: changes.uploadUrl === undefined ? found.uploadUrl : changes.uploadUrl,
          credentialsFingerprint: accessKeyId ? "f3e4d5c6" : found.credentialsFingerprint,
          revision: revision + 1,
          updatedAt: "2026-12-23T09:30:00.000Z",
        };
        locations = locations.map((one) => (one.name === next.name ? next : one));
        places = places.map((one) =>
          one.name === next.name ? { ...one, isPublic: next.isPublicBucket } : one,
        );
        return ok({ location: next });
      },
    ],
    [
      deleteStorageLocation,
      ({ params, query }) => {
        const wasMirror = formerMirrors.includes(params.name ?? "");
        const forgets = query.forgetCopies === "true";
        // A name with no settings left is only taken off the list.
        if (wasMirror && forgets && !locations.some(({ name }) => name === params.name)) {
          formerMirrors = formerMirrors.filter((name) => name !== params.name);
          return ok(null, 204);
        }
        const place = places.find(({ name }) => name === params.name);
        if (!place || !locations.some(({ name }) => name === params.name)) return missing();
        const by = Object.entries(pointers)
          .filter(([, name]) => name === place.name)
          .map(([role]) => role.replace("Location", ""));
        if (by.length > 0) {
          return refuse(
            409,
            "CONFLICT",
            "storage.location_in_use",
            `“${place.name}” is still in use (${by.join(", ")}). Point those elsewhere first.`,
            { by },
          );
        }
        if (Object.values(place.objects).some((count) => count > 0)) {
          return refuse(
            409,
            "CONFLICT",
            "storage.location_holds_objects",
            `Files are stored at “${place.name}”, so its bucket and endpoint cannot change and it cannot be removed. Move the files with a storage migration first.`,
          );
        }
        if (wasMirror && !forgets) {
          return refuse(
            409,
            "CONFLICT",
            "storage.location_keeps_copies",
            `“${place.name}” was the mirror, and copies of files are still there.`,
          );
        }
        formerMirrors = formerMirrors.filter((name) => name !== place.name);
        locations = locations.filter(({ name }) => name !== place.name);
        places = places.filter(({ name }) => name !== place.name);
        return ok(null, 204);
      },
    ],
    [
      testStorageLocation,
      ({ params }) => {
        if (!configured(params.name)) return missing();
        const passed = { ok: true, error: null };
        // The CDN bucket refuses the write, so the two steps after it never run.
        if (params.name === "cdn") {
          return ok({
            location: params.name,
            ok: false,
            put: { ok: false, error: "AccessDenied (403): Access Denied" },
            head: { ok: false, error: null },
            delete: { ok: false, error: null },
          });
        }
        return ok({ location: params.name, ok: true, put: passed, head: passed, delete: passed });
      },
    ],
    [
      setStoragePrivateLocation,
      ({ body }) => {
        const location = body.location as string | null;
        if (location !== null && !configured(location)) return missing();
        if (publicOne(location ?? pointers.activeLocation)) {
          return refuse(
            409,
            "CONFLICT",
            "storage.private_location_public",
            `“${location ?? pointers.activeLocation}” is publicly readable, so it cannot hold private files and generated documents.`,
          );
        }
        pointers.privateLocation = location;
        return ok(status());
      },
    ],
    [setStorageFallbackLocation, point("fallbackLocation")],
    [setStorageMirrorLocation, point("mirrorLocation")],
    [listStorageMigrations, (request) => cursored(migrations, request)],
    [
      startStorageMigration,
      ({ body }) => {
        const asked = body as Body<"startStorageMigration">;
        for (const name of [asked.source, asked.target]) if (!configured(name)) return missing();
        if (asked.source === asked.target) {
          return refuse(
            409,
            "CONFLICT",
            "storage.migration_same_store",
            "The source and the target are the same store.",
          );
        }
        if (migrations.some(({ status: now }) => now === "QUEUED" || now === "RUNNING")) {
          return refuse(
            409,
            "CONFLICT",
            "storage.migration_in_progress",
            "A migration between storage locations is already queued or running. Wait for it to end, or cancel it.",
          );
        }
        if (asked.activate && !asked.dryRun && asked.source !== pointers.activeLocation) {
          return refuse(
            409,
            "CONFLICT",
            "storage.migration_activate_not_active",
            `Only the active location can be switched away from: the active location is “${pointers.activeLocation}”, not “${asked.source}”.`,
          );
        }
        if (publicOne(asked.target)) {
          return refuse(
            409,
            "CONFLICT",
            "storage.migration_private_to_public",
            `“${asked.target}” is publicly readable, and the source holds private files. Choose a private target.`,
          );
        }
        const at = places.find(({ name }) => name === asked.source)!;
        const rowsTotal = Object.values(at.objects).reduce((sum, count) => sum + count, 0);
        // The next number after those asked for from the panel.
        const made = migration(`smg_${migrations.length}`, {
          source: asked.source,
          target: asked.target,
          dryRun: asked.dryRun ?? false,
          activate: !asked.dryRun && (asked.activate ?? false),
          rowsTotal,
          // A count is done at once; a move is asked about until it ends.
          ...(asked.dryRun
            ? {
                status: "COMPLETED" as const,
                tables: Object.fromEntries(
                  Object.entries(at.objects).map(([kind, rows]) => [kind, { rows, private: 0 }]),
                ),
                finishedAt: "2026-12-23T10:00:03.000Z",
              }
            : { status: "QUEUED" as const, finishedAt: null, startedAt: null }),
          createdAt: "2026-12-23T10:00:00.000Z",
        });
        migrations = [made, ...migrations];
        return ok({ migration: made }, 202);
      },
    ],
    [
      getStorageMigration,
      ({ params }) => {
        const found = migrations.find(({ id }) => id === params.id);
        return found ? ok({ migration: advance(found) }) : migrationMissing();
      },
    ],
    [
      cancelStorageMigration,
      ({ params }) => {
        const found = migrations.find(({ id }) => id === params.id);
        if (!found) return migrationMissing();
        if (found.status !== "QUEUED" && found.status !== "RUNNING") {
          return refuse(
            409,
            "CONFLICT",
            "storage.migration_not_running",
            `This migration is not queued or running (it is ${found.status}).`,
          );
        }
        return ok({ migration: replace({ ...found, cancelRequested: true }) });
      },
    ],
    [
      clearStorageMigrationSource,
      ({ params }) => {
        const found = migrations.find(({ id }) => id === params.id);
        if (!found) return migrationMissing();
        if (found.status !== "COMPLETED" || found.dryRun) {
          return refuse(
            409,
            "CONFLICT",
            "storage.migration_not_completed",
            `Only a completed migration that moved files can have its source cleared (this one is ${found.dryRun ? "DRY_RUN" : found.status}).`,
          );
        }
        if (found.sourceDeleteRequestedAt) {
          return refuse(
            409,
            "CONFLICT",
            "storage.source_deletion_requested",
            "Removing this migration's source copies has already been asked for.",
          );
        }
        const by = Object.entries({ ...pointers, privateLocation: status().privateLocation })
          .filter(([, name]) => name === found.source)
          .map(([role]) => role.replace("Location", ""));
        if (by.length > 0) {
          return refuse(
            409,
            "CONFLICT",
            "storage.source_in_use",
            `“${found.source}” still receives or serves files (${by.join(", ")}). Point those elsewhere before removing its copies.`,
          );
        }
        return ok(
          { migration: replace({ ...found, sourceDeleteRequestedAt: "2026-12-23T10:05:00.000Z" }) },
          202,
        );
      },
    ],
  ];
}
