import {
  applyImportJob,
  cancelImportJob,
  downloadImportFailures,
  downloadImportTemplate,
  listImportJobRecords,
  listImporters,
  previewImportJob,
  uploadImport,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body, Row } from "../shapes.ts";
import { runJob, type DetailedJob, type JobStore } from "./screen-exports.ts";
import { file, ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Importer = Row<"listImporters", "importers">;
type Touched = Row<"listImportJobRecords", "records">;

const IMPORTERS: Importer[] = [
  {
    key: "catalog.prices",
    label: "Prices",
    description: "The price of each product in each price context.",
    matchColumns: ["sku", "context"],
    matchAnyOf: false,
    columns: [
      { key: "sku", label: "SKU", type: "text", required: true },
      { key: "context", label: "Context", type: "text", required: true },
      { key: "price", label: "Price", type: "money" },
    ],
    columnParams: [],
  },
  {
    key: "catalog.redirects",
    label: "Redirects",
    description: "Old addresses and where they lead.",
    matchColumns: ["from"],
    matchAnyOf: false,
    columns: [
      { key: "from", label: "From", type: "text", required: true },
      { key: "to", label: "To", type: "text" },
    ],
    columnParams: [],
  },
  {
    key: "content.entries",
    label: "Entries",
    description: "The entries of one content type.",
    matchColumns: ["slug"],
    matchAnyOf: false,
    columns: [
      { key: "slug", label: "Slug", type: "text", required: true },
      { key: "title", label: "Title", type: "text" },
    ],
    columnParams: [
      {
        key: "typeKey",
        label: "Content type",
        labelKey: "transfer.filter.typeKey",
        required: true,
      },
    ],
  },
];

const TOKEN = "preview-token-0123456789abcdef";

const SUMMARY: NonNullable<DetailedJob["importPreview"]> = {
  totalRows: 53,
  counts: { create: 12, update: 36, skip: 3, error: 2 },
  extraColumns: ["note"],
  missingOptional: ["validTo"],
  samples: {
    error: [
      {
        action: "error",
        rowNumber: 7,
        errors: [{ column: "price", key: "transfer.import.cell.not_a_number", value: "abc" }],
      },
      {
        action: "error",
        rowNumber: 19,
        errors: [{ column: "sku", key: "transfer.import.future.unheard_of", value: "zzz" }],
      },
    ],
    skip: [
      {
        action: "skip",
        rowNumber: 14,
        reason: { column: "addressLine1", key: "transfer.import.customer.address_kept" },
      },
    ],
  },
};

const PREVIEW: Answer<"previewImportJob"> = {
  previewToken: TOKEN,
  expiresAt: "2099-01-01T00:00:00.000Z",
  summary: SUMMARY,
};

const missing = () =>
  refuse(404, "NOT_FOUND", "transfer.job_not_found", "There is no such export job.");

const TOUCHED: Touched[] = [
  { rowNumber: 2, targetType: "redirect", targetId: "rd_1", id: "tc_1", action: "CREATE" },
  { rowNumber: 3, targetType: "redirect", targetId: "rd_2", id: "tc_2", action: "UPDATE" },
];

export function importAnswers(store: JobStore): FixtureAnswer[] {
  return [
    [listImporters, () => ok({ importers: IMPORTERS })],
    [
      uploadImport,
      ({ params, body }) => {
        const sent = body as unknown;
        const part = sent instanceof FormData ? sent.get("file") : null;
        if (!(part instanceof File)) {
          return refuse(
            400,
            "BAD_REQUEST",
            "transfer.import.expected_multipart",
            "Send the spreadsheet as a multipart upload in the “file” field.",
          );
        }
        if (!/\.(csv|xlsx|jsonl)$/i.test(part.name)) {
          return refuse(
            415,
            "UNSUPPORTED_MEDIA_TYPE",
            "transfer.import.file.unsupported_format",
            "That file is not a CSV, an XLSX spreadsheet or a JSONL file.",
          );
        }
        const asked = sent instanceof FormData ? sent.get("params") : null;
        if (params.key === "content.entries" && typeof asked !== "string") {
          return refuse(
            400,
            "BAD_REQUEST",
            "transfer.import.params_malformed",
            "The import parameters must be a JSON object naming the values this importer accepts.",
          );
        }
        const made = store.jobs.find(({ id }) => id === "tj_import")!;
        Object.assign(made, {
          definitionKey: params.key,
          status: "QUEUED",
          fileName: part.name,
          rowCount: null,
        });
        return ok({ job: { id: "tj_import" } }, 201);
      },
    ],
    [
      previewImportJob,
      ({ params, query }) => {
        const found = store.jobs.find(({ id }) => id === params.id);
        if (!found) return missing();
        if (found.status === "RUNNING" || found.status === "READY") {
          return refuse(
            409,
            "CONFLICT",
            "transfer.import.preview.not_previewable",
            "That import is running, or has written records, so it can no longer be previewed.",
          );
        }
        const became = {
          status: "PREVIEWED",
          importPreview: SUMMARY,
          importResult: null,
          errorKey: null,
          rowCount: SUMMARY.totalRows,
        } as Partial<DetailedJob>;
        if (query.background !== "true") {
          Object.assign(found, became);
          return ok(PREVIEW);
        }
        Object.assign(found, { importPreview: null, importResult: null });
        runJob(store, found.id!, became);
        return ok({ previewToken: TOKEN, status: "RUNNING" }, 202);
      },
    ],
    [
      cancelImportJob,
      ({ params }) => {
        const found = store.jobs.find(({ id }) => id === params.id);
        if (!found) return missing();
        if (found.status !== "RUNNING") return ok({ cancelled: false });
        store.next.set(
          found.id!,
          found.importPreview
            ? { status: "FAILED", errorKey: "transfer.import.cancelled" }
            : { status: "QUEUED", progress: 0 },
        );
        return ok({ cancelled: true });
      },
    ],
    [
      applyImportJob,
      ({ body, params, query }) => {
        const asked = body as Body<"applyImportJob">;
        if (asked.previewToken !== TOKEN) {
          return refuse(
            400,
            "BAD_REQUEST",
            "transfer.import.preview.expired",
            "The preview has expired; check the file again.",
          );
        }
        const mode = asked.mode ?? "all_or_nothing";
        const did = {
          mode,
          counts:
            mode === "best_effort"
              ? { created: 12, updated: 36, skipped: 3, failed: 2 }
              : { created: 0, updated: 0, skipped: 0, failed: 1 },
          failedRows: mode === "best_effort" ? 2 : 1,
          abortedWithoutWriting: mode !== "best_effort",
        };
        const became = {
          status: did.abortedWithoutWriting ? "FAILED" : "READY",
          failedCount: did.failedRows,
          importResult: did,
        } as Partial<DetailedJob>;
        if (query.background !== "true") {
          const found = store.jobs.find(({ id }) => id === params.id);
          if (found) Object.assign(found, became);
          return ok(did);
        }
        runJob(store, params.id!, became);
        return ok({ status: "RUNNING" }, 202);
      },
    ],
    [listImportJobRecords, (request) => paged("records", TOUCHED, request)],
    [downloadImportFailures, () => file("redirects-refused.csv", "from,to,reason\n/a,/b,bad\n")],
    [
      downloadImportTemplate,
      () => file("prices-template.csv", "sku,context,price\nA1,retail,100\n"),
    ],
  ];
}
