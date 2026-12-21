import {
  adjustWallet,
  backfillWallets,
  getWallet,
  listWalletEntries,
  listWallets,
  setWalletStatus,
  summariseWalletEntries,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, refuse, type FixtureAnswer, type FixtureRequest } from "./screen-answers.ts";
import { cursored } from "./screen-cursor.ts";

type Wallet = Answer<"getWallet">["wallet"];
type Entry = Row<"listWalletEntries", "items">;
type Owned = Wallet & { owner: string };

const wallet = (
  id: string,
  owner: string,
  title: string,
  currencyCode: string,
  balanceMinor: number,
  heldMinor: number,
  isDefault: boolean,
): Owned => ({
  id,
  owner,
  title,
  code: id.replace("wal_", ""),
  currencyCode,
  balanceMinor,
  settledMinor: balanceMinor,
  heldMinor,
  availableMinor: balanceMinor - heldMinor,
  driftMinor: 0,
  drifted: false,
  isDefault,
  purpose: null,
  status: "ACTIVE",
});

const entry = (
  id: string,
  code: number,
  kind: string,
  direction: Entry["direction"],
  amountMinor: number,
  balanceAfterMinor: number,
  currencyCode: string,
  createdAt: string,
  reason: string | null = null,
): Entry => ({
  id,
  code,
  kind,
  direction,
  amountMinor,
  balanceAfterMinor,
  currencyCode,
  createdAt,
  reason,
  reference: { type: "order", id: "ord_1" },
});

/** Invented wallets and their ledgers, every figure in the smallest unit of its currency. */
export function walletAnswers(): FixtureAnswer[] {
  let wallets: Owned[] = [
    wallet("wal_main", "usr_negar", "Main wallet", "IRT", 350000, 120000, true),
    wallet("wal_eur", "usr_negar", "Euro wallet", "EUR", 4500, 0, false),
  ];
  let entries: Record<string, Entry[]> = {
    wal_main: [
      entry(
        "ent_2",
        1032,
        "ORDER_REFUND",
        "CREDIT",
        200000,
        350000,
        "IRT",
        "2026-12-17T10:00:00.000Z",
      ),
      entry(
        "ent_1",
        1031,
        "ADMIN_ADJUST",
        "CREDIT",
        150000,
        150000,
        "IRT",
        "2026-12-10T10:00:00.000Z",
        "Apology",
      ),
    ],
    wal_eur: [
      entry("ent_3", 2001, "DEPOSIT", "CREDIT", 4500, 4500, "EUR", "2026-12-11T10:00:00.000Z"),
    ],
  };
  const seen = new Map<string, Owned>();

  const missing = () => refuse(404, "NOT_FOUND", "wallet.not_found", "There is no such wallet.");
  const bare = ({ owner: _owner, ...rest }: Owned): Wallet => rest;
  const find = ({ params }: FixtureRequest) => wallets.find(({ id }) => id === params.id);

  return [
    [
      listWallets,
      ({ query }) => {
        if (!query.userId) {
          return refuse(400, "BAD_REQUEST", "validation.failed", "userId is required.");
        }
        const rows = wallets.filter(({ owner }) => owner === query.userId).map(bare);
        return ok({ wallets: rows, total: rows.length, page: 1, pageSize: 20 });
      },
    ],
    [
      getWallet,
      (request) => {
        const found = find(request);
        if (!found) return missing();
        const rows = entries[found.id] ?? [];
        return ok({ wallet: bare(found), entries: [], page: 1, pageSize: 20, total: rows.length });
      },
    ],
    [
      listWalletEntries,
      (request) => {
        const found = find(request);
        return found ? cursored(entries[found.id] ?? [], request) : missing();
      },
    ],
    [
      summariseWalletEntries,
      (request) => {
        const found = find(request);
        if (!found) return missing();
        const rows = entries[found.id] ?? [];
        const kinds = new Map<
          string,
          { kind: string; direction: Entry["direction"]; count: number; totalMinor: number }
        >();
        for (const one of rows) {
          const key = `${one.kind}:${one.direction}`;
          const was = kinds.get(key) ?? {
            kind: one.kind,
            direction: one.direction,
            count: 0,
            totalMinor: 0,
          };
          kinds.set(key, {
            ...was,
            count: was.count + 1,
            totalMinor: was.totalMinor + one.amountMinor,
          });
        }
        return ok({
          walletId: found.id,
          currencyCode: found.currencyCode,
          from: null,
          to: null,
          openingMinor: 0,
          closingMinor: found.settledMinor ?? 0,
          kinds: [...kinds.values()],
        });
      },
    ],
    [
      adjustWallet,
      (request) => {
        const found = find(request);
        if (!found) return missing();
        const key = String(request.body.idempotencyKey ?? "");
        // The same key is the same adjustment: it is answered again, not recorded again.
        if (key && seen.has(key)) return ok({ wallet: bare(seen.get(key)!) });
        const minor = Number(request.body.amountMinor);
        const credit = request.body.direction === "CREDIT";
        if (!credit && minor > found.availableMinor) {
          return refuse(409, "CONFLICT", "wallet.insufficient_funds", "More than is available.");
        }
        const balanceMinor = (found.balanceMinor ?? 0) + (credit ? minor : -minor);
        const next: Owned = {
          ...found,
          balanceMinor,
          settledMinor: balanceMinor,
          availableMinor: balanceMinor - (found.heldMinor ?? 0),
        };
        wallets = wallets.map((one) => (one.id === next.id ? next : one));
        const code = 3000 + (entries[found.id]?.length ?? 0);
        entries = {
          ...entries,
          [found.id]: [
            entry(
              `ent_${code}`,
              code,
              "ADMIN_ADJUST",
              credit ? "CREDIT" : "DEBIT",
              minor,
              balanceMinor,
              found.currencyCode,
              "2026-12-21T08:00:00.000Z",
              String(request.body.reason),
            ),
            ...(entries[found.id] ?? []),
          ],
        };
        if (key) seen.set(key, next);
        return ok({ wallet: bare(next) });
      },
    ],
    [
      setWalletStatus,
      (request) => {
        const found = find(request);
        if (!found) return missing();
        const next = { ...found, status: String(request.body.status) };
        wallets = wallets.map((one) => (one.id === next.id ? next : one));
        return ok({ wallet: bare(next) });
      },
    ],
    [backfillWallets, () => ok({ usersProcessed: 12 })],
  ];
}
