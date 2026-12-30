import {
  createTermsDocument,
  createTermsDocumentVersion,
  getTermsDocument,
  listTermsDocuments,
  publishTermsDocumentVersion,
  updateTermsDocument,
  updateTermsDocumentVersion,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Document = Answer<"getTermsDocument">;
type Version = Document["versions"][number];

const HOUR = 3_600_000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();

const version = (number: number, more: Partial<Version>): Version => ({
  id: `tdv_${number}`,
  version: number,
  state: "effective",
  isCurrent: false,
  bodies: { en: `The terms of version ${number}.`, fa: `شرایط نسخهٔ ${number}.` },
  effectiveAt: "2026-03-21T00:00:00.000Z",
  publishedAt: "2026-03-16T10:00:00.000Z",
  createdAt: "2026-03-10T10:00:00.000Z",
  updatedAt: "2026-03-10T10:00:00.000Z",
  ...more,
});

const document = (
  key: string,
  title: string,
  versions: Version[],
  more: Partial<Document> = {},
): Document => ({
  key,
  title,
  isRequired: true,
  requiredAtRegistration: false,
  currentVersion: versions.find((one) => one.isCurrent)?.version ?? null,
  versionCount: versions.length,
  versions,
  createdAt: "2025-10-04T09:00:00.000Z",
  updatedAt: ago(24),
  ...more,
});

const DRAFT = { state: "draft", effectiveAt: null, publishedAt: null } as const;

const shipped = (): Document[] => [
  document(
    "terms",
    "Terms of use",
    [
      version(2, { bodies: { fa: "شرایط نسخهٔ ۲." } }),
      version(3, {
        isCurrent: true,
        effectiveAt: "2026-09-23T00:00:00.000Z",
        publishedAt: "2026-09-19T10:00:00.000Z",
      }),
      // Always ahead of the day it is read on.
      version(4, { state: "scheduled", effectiveAt: ago(-240), publishedAt: ago(20) }),
      version(5, DRAFT),
    ],
    { requiredAtRegistration: true },
  ),
  document("privacy", "Privacy notice", [version(1, {}), version(2, { isCurrent: true })], {
    requiredAtRegistration: true,
  }),
  document("comment-rules", "Comment rules", [version(1, { isCurrent: true })], {
    isRequired: false,
  }),
  document("lookup-terms", "Lookup terms", [version(1, DRAFT)]),
];

const missing = () => refuse(404, "NOT_FOUND", "documents.not_found", "There is no such document.");

export function documentAnswers(): FixtureAnswer[] {
  const documents = shipped();
  const find = (key: unknown) => documents.find((one) => one.key === key);
  const settle = (one: Document) => {
    one.updatedAt = new Date().toISOString();
    one.versionCount = one.versions.length;
    one.currentVersion = one.versions.find(({ isCurrent }) => isCurrent)?.version ?? null;
  };

  return [
    [
      listTermsDocuments,
      (request) =>
        paged(
          "documents",
          // The list says how many versions there are and leaves their texts out.
          documents.map(({ versions: _versions, ...row }) => row),
          request,
        ),
    ],
    [
      getTermsDocument,
      ({ params }) => {
        const found = find(params.key);
        return found ? ok(structuredClone(found)) : missing();
      },
    ],
    [
      createTermsDocument,
      ({ body }) => {
        const { key, title, ...more } = body as Body<"createTermsDocument">;
        if (find(key)) {
          return refuse(409, "CONFLICT", "documents.key_taken", "This key is already taken.");
        }
        const made = document(key, title, [], more);
        documents.push(made);
        return ok(structuredClone(made), 201);
      },
    ],
    [
      updateTermsDocument,
      ({ params, body }) => {
        const found = find(params.key);
        if (!found) return missing();
        Object.assign(found, body);
        settle(found);
        return ok(structuredClone(found));
      },
    ],
    [
      createTermsDocumentVersion,
      ({ params, body }) => {
        const found = find(params.key);
        if (!found) return missing();
        const number = Math.max(0, ...found.versions.map((one) => one.version ?? 0)) + 1;
        const made = version(number, {
          ...DRAFT,
          ...(body as Body<"createTermsDocumentVersion">),
          createdAt: new Date().toISOString(),
        });
        found.versions.push(made);
        settle(found);
        return ok(structuredClone(made), 201);
      },
    ],
    [
      updateTermsDocumentVersion,
      ({ params, body }) => {
        const found = find(params.key);
        const draft = found?.versions.find((one) => String(one.version) === params.version);
        if (!found || !draft) return missing();
        if (draft.state !== "draft") return published();
        Object.assign(draft, body, { updatedAt: new Date().toISOString() });
        settle(found);
        return ok(structuredClone(draft));
      },
    ],
    [
      publishTermsDocumentVersion,
      ({ params }) => {
        const found = find(params.key);
        const draft = found?.versions.find((one) => String(one.version) === params.version);
        if (!found || !draft) return missing();
        if (draft.state !== "draft") return published();
        const now = new Date().toISOString();
        const from = draft.effectiveAt ?? now;
        // Beside one that already took effect after its date, it would never be in force.
        const over = found.versions.find(
          (one) => one.state === "effective" && (one.effectiveAt ?? "") > from,
        );
        if (over) {
          return refuse(
            409,
            "CONFLICT",
            "documents.version_never_in_force",
            `Version ${over.version} took effect after the date of this one, so this one would never be in force. Choose a later date, or none to put it in force now.`,
          );
        }
        draft.publishedAt = now;
        draft.effectiveAt ??= now;
        const ahead = draft.effectiveAt > now;
        draft.state = ahead ? "scheduled" : "effective";
        if (!ahead) for (const one of found.versions) one.isCurrent = one === draft;
        settle(found);
        return ok(structuredClone(draft));
      },
    ],
  ];
}

const published = () =>
  refuse(409, "CONFLICT", "documents.version_published", "A published version does not change.");
