import {
  adjustWallet,
  backfillWallets,
  createWallet,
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

const OWNERS: Record<string, string> = {
  usr_negar: "Negar Rezaei",
  usr_ali: "Ali Nouri",
  usr_hossein: "Hossein Moradi",
};
const person = (id: string, displayName: string) => ({
  id,
  displayName,
  avatarUrl: null,
  deleted: false,
});

const wallet = (
  id: string,
  owner: string,
  title: string,
  currencyCode: string,
  balanceMinor: number,
  heldMinor: number,
  isDefault: boolean,
  more: Partial<Wallet> = {},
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
  freeze: null,
  user: person(owner, OWNERS[owner] ?? owner),
  ...more,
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
  reference: Entry["reference"] = null,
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
  reference,
});

/** Invented wallets and their ledgers, every figure in the smallest unit of its currency. */
export function walletAnswers(): FixtureAnswer[] {
  let wallets: Owned[] = [
    wallet("wal_main", "usr_negar", "Main wallet", "IRT", 350000, 120000, true),
    wallet("wal_eur", "usr_negar", "Euro wallet", "EUR", 4500, 0, false),
    wallet("wal_ali", "usr_ali", "Main wallet", "IRT", 90000, 0, true, {
      drifted: true,
      driftMinor: 5000,
    }),
    wallet("wal_gift", "usr_ali", "Yalda gift", "IRT", 70000, 0, false, {
      status: "FROZEN",
      freeze: {
        at: "2026-12-15T07:35:00.000Z",
        reason: "A suspicious sign-in",
        by: person("usr_sara", "Sara Mohammadi"),
        depositId: null,
      },
    }),
    // Its top-up was refunded after the credit was spent: see the deposit it names.
    wallet("wal_hossein", "usr_hossein", "Main wallet", "IRT", 0, 0, true, {
      status: "FROZEN",
      freeze: { at: "2026-12-18T14:50:00.000Z", reason: null, by: null, depositId: "dep_5" },
    }),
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
        null,
        { type: "order", id: "ord_1", label: "QK-10482" },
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
      entry(
        "ent_3",
        2001,
        "DEPOSIT",
        "CREDIT",
        4500,
        4500,
        "EUR",
        "2026-12-11T10:00:00.000Z",
        null,
        {
          type: "wallet_deposit",
          id: "dep_2",
        },
      ),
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
        const rows = wallets
          .filter(({ owner }) => !query.userId || owner === query.userId)
          .map(bare);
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
        if (!found) return missing();
        const { kind } = request.query;
        const rows = (entries[found.id] ?? []).filter((one) => !kind || one.kind === kind);
        return cursored(rows, request);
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
        const status = String(request.body.status);
        const next = {
          ...found,
          status,
          freeze:
            status === "FROZEN"
              ? {
                  at: "2026-12-21T09:00:00.000Z",
                  reason: (request.body.reason as string | undefined) ?? null,
                  by: person("usr_sara", "Sara Mohammadi"),
                  depositId: null,
                }
              : null,
        };
        wallets = wallets.map((one) => (one.id === next.id ? next : one));
        return ok({ wallet: bare(next) });
      },
    ],
    [
      createWallet,
      ({ body }) => {
        const owner = String(body.ownerUserId);
        const code = String(body.code ?? `w${wallets.length + 1}`);
        const mine = wallets.find((one) => one.owner === owner && one.code === code);
        if (mine) {
          return mine.currencyCode === body.currencyCode
            ? ok({ wallet: bare(mine) })
            : refuse(
                409,
                "CONFLICT",
                "wallet.code_taken_other_currency",
                "This customer has a wallet with this code in another currency.",
              );
        }
        const made: Owned = {
          ...wallet(
            `wal_${code}`,
            owner,
            String(body.title),
            String(body.currencyCode),
            0,
            0,
            body.isDefault === true,
          ),
          code,
        };
        wallets = [...wallets, made];
        return ok({ wallet: bare(made) }, 201);
      },
    ],
    [backfillWallets, () => ok({ usersProcessed: 12 })],
  ];
}
