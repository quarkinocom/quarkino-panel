import {
  createExportDestination,
  deleteExportDestination,
  getExportDestination,
  listExportDestinations,
  updateExportDestination,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body, Row } from "../shapes.ts";
import { ok, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Destination = Row<"listExportDestinations", "destinations">;
type Created = Body<"createExportDestination">;
type Changes = Body<"updateExportDestination">;

const destination = (
  id: string,
  label: string,
  bucket: string,
  more: Partial<Destination> = {},
): Destination => ({
  id,
  label,
  kind: "S3",
  endpoint: "https://s3.example.test",
  bucket,
  region: "auto",
  pathPrefix: "exports/",
  credentialsFingerprint: `${id.slice(-1)}3f1…9c2e`,
  createdAt: "2026-03-10T08:00:00.000Z",
  updatedAt: "2026-03-12T08:00:00.000Z",
  ...more,
});

const DESTINATIONS: Destination[] = [
  destination("dst_1", "Warehouse bucket", "warehouse-feed"),
  destination("dst_2", "Accounting archive", "acct-archive", {
    endpoint: "https://storage.example.test",
    updatedAt: "2026-01-02T08:00:00.000Z",
  }),
];

/** The one the fixtures say two schedules still deliver to. */
export const DESTINATION_IN_USE = "dst_1";

const missing = () =>
  refuse(404, "NOT_FOUND", "transfer.destination.not_found", "There is no such destination.");

const refused = (endpoint: string | undefined) =>
  endpoint !== undefined && !endpoint.startsWith("https://")
    ? {
        ok: false as const,
        status: 400,
        body: {
          error: {
            code: "VALIDATION_FAILED",
            key: "transfer.destination.endpoint_not_tls",
            message: "The address must use https.",
            details: { fields: { endpoint: "The address must use https." } },
          },
        },
      }
    : null;

const taken = () =>
  refuse(409, "CONFLICT", "transfer.destination.duplicate_label", "This label is already used.");

export function exportDestinationAnswers(): FixtureAnswer[] {
  let destinations = structuredClone(DESTINATIONS);
  const find = (id: unknown) => destinations.find((one) => one.id === id);

  return [
    [listExportDestinations, () => ok({ destinations } satisfies Answer<"listExportDestinations">)],
    [
      getExportDestination,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ destination: found }) : missing();
      },
    ],
    [
      createExportDestination,
      ({ body }) => {
        const wanted = body as Created;
        const refusal = refused(wanted.endpoint);
        if (refusal) return refusal;
        if (destinations.some(({ label }) => label === wanted.label)) return taken();
        const made = destination(`dst_${destinations.length + 1}`, wanted.label, wanted.bucket, {
          endpoint: wanted.endpoint,
          ...(wanted.region ? { region: wanted.region } : {}),
          ...(wanted.pathPrefix ? { pathPrefix: wanted.pathPrefix } : {}),
        });
        destinations.push(made);
        return ok({ destination: made }, 201);
      },
    ],
    [
      updateExportDestination,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const changes = body as Changes;
        const refusal = refused(changes.endpoint);
        if (refusal) return refusal;
        if (Boolean(changes.accessKeyId) !== Boolean(changes.secretAccessKey)) {
          return {
            ok: false,
            status: 400,
            body: {
              error: {
                code: "VALIDATION_FAILED",
                key: "transfer.destination.credential_half",
                message: "The key changes with both halves together.",
                details: {
                  fields: { secretAccessKey: "The key changes with both halves together." },
                },
              },
            },
          };
        }
        if (
          changes.label &&
          destinations.some((one) => one.label === changes.label && one !== found)
        ) {
          return taken();
        }
        const { accessKeyId, secretAccessKey, ...rest } = changes;
        const next: Destination = {
          ...found,
          ...rest,
          ...(accessKeyId && secretAccessKey ? { credentialsFingerprint: "b7e0…44d1" } : {}),
          updatedAt: "2026-04-01T08:00:00.000Z",
        };
        destinations = destinations.map((one) => (one.id === found.id ? next : one));
        return ok({ destination: next });
      },
    ],
    [
      deleteExportDestination,
      ({ params }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (found.id === DESTINATION_IN_USE) {
          return refuse(
            400,
            "BAD_REQUEST",
            "transfer.destination.in_use",
            "2 scheduled exports still deliver to this destination.",
            {
              total: 2,
              schedules: [
                {
                  id: "sch_1",
                  name: "Orders for the warehouse",
                  exporterKey: "commerce.orders",
                  installed: true,
                },
              ],
              hidden: 1,
            },
          );
        }
        destinations = destinations.filter((one) => one.id !== found.id);
        return ok(null, 204);
      },
    ],
  ];
}
