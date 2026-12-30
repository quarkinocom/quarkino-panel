/**
 * The backend's own answers to the auth calls, without a backend.
 *
 * CLAUDE.md says of the fixture layer: *"Fixtures are a `Transport`, so
 * development, tests and E2E drive the same ones."* That was true of lists and
 * not of authentication — `handleAuthAction` needs `API_BACKEND` and
 * `API_BASE_URL` and answers *unconfigured* without them, so signing in
 * required a real server.
 *
 * And it could not be worked around from a test. The handler calls the backend
 * **from the server**, so a browser-side request interception never sees it.
 *
 * What is swapped here is only the upstream transport — the *last* hop. Every
 * response below is shaped like the backend's own, so `readSession`,
 * `storeCredentials` and the cookie handling are the same code on this path as
 * on the real one. That matters more than the convenience: the rule is that
 * **the browser never holds a token**, and a fixture path that took a shortcut
 * around `storeCredentials` would be a path where that rule is untested.
 */
import { subscribeRealtimeSse } from "../generated/quarkino-operations.ts";
import type { BackendConfig } from "../session/backend.ts";
import { provesWork, type ProofChallenge } from "../session/proof-of-work.ts";
import { isFileAnswer } from "../file-answer.ts";
import type { RequestSpec } from "../transport.ts";
import { answerShell, unopened } from "./shell.ts";
import { createScreenFixtures, isScreenCall } from "./screens.ts";
import { FIXTURE_WORKSPACES } from "./workspaces.ts";

/**
 * The operator a fixture session signs in as.
 *
 * Named the way the backend names a person — `firstName` and `lastName`, as
 * Quarkino's `/admin/auth/me` declares them — and **not** `displayName`, which it
 * does not send. The fixture had one, `readSession` rightly ignored it, and
 * the session's name came out empty; nothing read the name until the account
 * menu did. A fixture that sends a shape the server does not produce
 * tests nothing.
 */
export const FIXTURE_OPERATOR = {
  id: "usr_fixture",
  email: "operator@example.test",
  firstName: "Fixture",
  lastName: "Operator",
  capabilities: [
    "content:manage",
    "media:manage",
    "users:manage",
    "instance:manage",
    "locales:manage",
    "messages:manage",
    "orders:manage",
    "order_desk:manage",
    "history:search",
  ],
  twoFactor: { enabled: false, hasPasskey: false, policy: "optional" },
  passwordChangeRequired: false,
};

/**
 * Addresses whose sign-in is not over with the password, all with the
 * operator's own password.
 */
export const FIXTURE_SECOND_STEP = {
  /** Owes a second factor. */
  twoFactor: "two-factor@example.test",
  code: "123456",
  /** The id of the passkey that operator also has. */
  passkey: "fixture-passkey",
  /** Has failed too often, and must solve a puzzle first. */
  proof: "proof@example.test",
  /** The same, on an instance that asks for a CAPTCHA instead. */
  captcha: "captcha@example.test",
} as const;

/** An operator still on the password they were given. */
export const FIXTURE_FIRST_PASSWORD = {
  email: "first-password@example.test",
  accessToken: "fixture-first-password-access-token",
  /** What the backend says of a password that is too short. */
  tooShort: "Use at least 8 characters.",
} as const;

/** The one reset link the fixture backend honours, as often as it is used. */
export const FIXTURE_RESET_TOKEN = "fixture-reset-token";

const FIXTURE_PASSKEY_TOKEN = "fixture-passkey-token";
const FIXTURE_CHALLENGE_TOKEN = "fixture-two-factor-challenge";
/** Easy on purpose: what is being shown is the exchange, not the wait. */
const FIXTURE_PROOF: ProofChallenge = { prefix: "fixture-proof", difficulty: 8 };

/** Anything at all, as long as it is not a real credential. */
const FIXTURE_ACCESS_TOKEN = "fixture-access-token";
const FIXTURE_REFRESH_TOKEN = "fixture-refresh-token";
const FIXTURE_STEP_UP_TOKEN = "fixture-step-up-token";

/**
 * Addresses and a token the fixture backend rate-limits, so the panel's answer
 * to a 429 can be driven without a server that is actually throttling.
 *
 * Two addresses because Quarkino's fourteen auth 429s declare no header at
 * all, and whether it sends one in practice is an open question — so
 * both shapes are served, and the panel has to be right either way.
 */
export const FIXTURE_THROTTLED = {
  /** Refused with `Retry-After`, in the seconds form. */
  withWait: "throttled@example.test",
  /** Refused with no `Retry-After`: the case with nothing to count down. */
  withoutWait: "throttled-silently@example.test",
  /** The stated wait. */
  seconds: 30,
  /** A refresh token whose refresh the backend refuses for now, not for good. */
  refreshToken: "fixture-throttled-refresh-token",
} as const;

/** A 429 in the backend's own envelope. */
function throttled(wait: boolean): Response {
  return json(
    { error: { code: "RATE_LIMITED", key: "error.rate_limited", message: "Too many attempts." } },
    429,
    wait ? [["retry-after", String(FIXTURE_THROTTLED.seconds)]] : [],
  );
}

/** A 401, with the key the backend names it by. */
function refused(key: string): Response {
  return json({ error: { code: "UNAUTHORIZED", key, message: "Refused." } }, 401);
}

/** A 400, with the key the backend names it by. */
function invalid(key: string, message: string): Response {
  return json({ error: { code: "BAD_REQUEST", key, message } }, 400);
}

function json(body: unknown, status = 200, extra: [string, string][] = []): Response {
  // A list of pairs rather than a record, because the backend sets two
  // cookies and a record cannot hold two `set-cookie` keys.
  const headers = new Headers({ "content-type": "application/json" });
  for (const [name, value] of extra) headers.append(name, value);
  return new Response(JSON.stringify(body), { status, headers });
}

/**
 * Quarkino carries its credential in cookies, never in the body — which is
 * what `storeCredentials` reads.
 */
function credentialHeaders(
  config: BackendConfig,
  accessToken: string = FIXTURE_ACCESS_TOKEN,
): [string, string][] {
  // The backend sets its session cookies upstream — Quarkino's login *"sets the
  // session cookies"*, plural, and its refresh reads the second one.
  const names = config.cookieNames;
  return [
    ["set-cookie", `${names.access}=${accessToken}; Path=/; HttpOnly; SameSite=Lax`],
    ["set-cookie", `${names.refresh}=${FIXTURE_REFRESH_TOKEN}; Path=/auth; HttpOnly; SameSite=Lax`],
  ];
}

/** What a sign-in and a step-up set, and a refresh does not. */
function stepUpHeader(config: BackendConfig): [string, string] {
  return [
    "set-cookie",
    `${config.cookieNames.stepUp}=${FIXTURE_STEP_UP_TOKEN}; Path=/; HttpOnly; SameSite=Strict`,
  ];
}

/**
 * Whether a call presents the credential a fixture session was given.
 *
 * Checked by **value**, not by presence. The first version accepted any
 * `authorization` or `cookie` header at all, and that is how the panel
 * shipped presenting `access_token=1` — the marker the panel kept
 * instead of the token — to every `/me`, refresh and logout for as long as it
 * existed. A fixture that accepts anything tests nothing.
 */
function presents(init: RequestInit, token: string, cookieName: string): boolean {
  const cookie = new Headers(init.headers).get("cookie") ?? "";
  return cookie.split(/;\s*/).includes(`${cookieName}=${token}`);
}

/** Credentials a fixture sign-in accepts. Anything else is a real 401. */
const ACCEPTED = { email: FIXTURE_OPERATOR.email, password: "fixture" };

/**
 * Answer one upstream auth call.
 *
 * Returns `null` for a path this does not know, so the caller falls through to
 * the real transport rather than inventing an answer — a fixture that
 * swallowed an unknown path would turn a routing mistake into a silent
 * success.
 */
export async function fixtureUpstream(
  config: BackendConfig,
  path: string,
  init: RequestInit,
): Promise<Response | null> {
  if (path === config.loginPath) {
    const body = typeof init.body === "string" ? safeParse(init.body) : null;

    if (body?.email === FIXTURE_THROTTLED.withWait) return throttled(true);
    if (body?.email === FIXTURE_THROTTLED.withoutWait) return throttled(false);

    // A wrong password must fail, and fail the way the backend fails. A
    // fixture that signed everybody in would leave the failure path — the one
    // an operator actually meets — untested.
    const { twoFactor, proof, captcha } = FIXTURE_SECOND_STEP;
    // Before the password, as the backend does: the puzzle says nothing about
    // whether the password was right.
    if (body?.email === captcha) {
      return json({ challengeRequired: true, captcha: { provider: "turnstile" } });
    }
    if (
      body?.email === proof &&
      !(body.powPrefix === FIXTURE_PROOF.prefix && provesWork(FIXTURE_PROOF, `${body.powSolution}`))
    ) {
      return json({ challengeRequired: true, powChallenge: FIXTURE_PROOF });
    }

    const known: unknown[] = [ACCEPTED.email, twoFactor, proof, FIXTURE_FIRST_PASSWORD.email];
    if (!body || !known.includes(body.email) || body.password !== ACCEPTED.password) {
      return json(
        // `UNAUTHORIZED`, because that is the example Quarkino's own
        // `ErrorResponse` schema gives for `error.code`. The first version of
        // this fixture invented `invalid_credentials`, which is not a code the
        // backend sends — so the panel fell through to its generic failure
        // message and the E2E caught it. A fixture that sends a shape the
        // server does not produce tests nothing.
        {
          error: {
            code: "UNAUTHORIZED",
            key: "auth.invalid_credentials",
            message: "Wrong email or password.",
          },
        },
        401,
      );
    }

    if (body.email === twoFactor) {
      return json({ twoFactorRequired: true, challengeToken: FIXTURE_CHALLENGE_TOKEN });
    }
    if (body.email === FIXTURE_FIRST_PASSWORD.email) {
      // A token of its own each time: the browser tests sign in this person from
      // several workers at once, and one replacing the password must not be
      // undone by another signing in.
      const token = `${FIXTURE_FIRST_PASSWORD.accessToken}-${++firstPassword.signIns}`;
      return json({ admin: firstPasswordOperator(token) }, 200, credentialHeaders(config, token));
    }
    return json({ admin: FIXTURE_OPERATOR }, 200, [
      ...credentialHeaders(config),
      stepUpHeader(config),
    ]);
  }

  if (path === config.twoFactorPath) {
    const body = typeof init.body === "string" ? safeParse(init.body) : null;
    const webauthn = body?.webauthn as
      { authToken?: unknown; response?: { id?: unknown } } | undefined;
    const proven = webauthn
      ? webauthn.authToken === FIXTURE_PASSKEY_TOKEN &&
        webauthn.response?.id === FIXTURE_SECOND_STEP.passkey
      : body?.code === FIXTURE_SECOND_STEP.code;
    if (body?.challengeToken !== FIXTURE_CHALLENGE_TOKEN || !proven) {
      return refused("security.invalid_two_factor_challenge");
    }
    return json({ authenticated: true }, 200, [...credentialHeaders(config), stepUpHeader(config)]);
  }

  if (path === config.passkeyOptionsPath) {
    const body = typeof init.body === "string" ? safeParse(init.body) : null;
    if (body?.challengeToken !== FIXTURE_CHALLENGE_TOKEN) {
      return refused("security.invalid_two_factor_challenge");
    }
    return json({
      options: {
        challenge: "Zml4dHVyZS1jaGFsbGVuZ2U",
        rpId: "localhost",
        allowCredentials: [],
        userVerification: "preferred",
      },
      token: FIXTURE_PASSKEY_TOKEN,
    });
  }

  if (path === config.refreshPath) {
    const names = config.cookieNames;
    if (presents(init, FIXTURE_THROTTLED.refreshToken, names.refresh)) return throttled(true);
    // The backend's own contract: Quarkino reads its `refresh_token` cookie.
    if (!presents(init, FIXTURE_REFRESH_TOKEN, names.refresh)) {
      return refused("auth.refresh_invalid");
    }

    return json({ message: "Session refreshed." }, 200, credentialHeaders(config));
  }

  if (path === config.logoutPath) {
    return json({ message: "Signed out." });
  }

  if (path === config.mePath) {
    const first = firstPasswordToken(init, config.cookieNames.access);
    if (first && init.method === "PATCH") {
      const body = typeof init.body === "string" ? safeParse(init.body) : null;
      if (body?.currentPassword !== ACCEPTED.password) {
        return refused("auth.current_password_incorrect");
      }
      if (`${body.newPassword}`.length < 8) return tooShort();
      firstPassword.replaced.add(first);
    }
    if (first) return json({ admin: firstPasswordOperator(first) }, 200);
    if (!presents(init, FIXTURE_ACCESS_TOKEN, config.cookieNames.access)) {
      return refused("auth.missing_or_invalid_access_token");
    }
    return json({ admin: FIXTURE_OPERATOR }, 200);
  }

  if (path === config.workspacesPath || path === config.accessPath) {
    // A first password, once replaced, is the same session with nothing held
    // back any more: the backend keeps the session that changed it.
    const first = firstPasswordToken(init, config.cookieNames.access);
    const cleared = first !== undefined && firstPassword.replaced.has(first);
    if (!cleared && !presents(init, FIXTURE_ACCESS_TOKEN, config.cookieNames.access)) {
      return refused("auth.missing_or_invalid_access_token");
    }
    if (path === config.workspacesPath) return json({ organizations: FIXTURE_MEMBERSHIPS });
    return fixtureAccess(new Headers(init.headers).get(config.workspaceHeader));
  }

  if (path === config.passwordResetPath) {
    const body = typeof init.body === "string" ? safeParse(init.body) : null;
    if (body?.email === FIXTURE_THROTTLED.withWait) return throttled(true);
    return json({ message: "If that address has an account, a link is on its way." });
  }

  if (path === config.passwordResetCompletePath) {
    const body = typeof init.body === "string" ? safeParse(init.body) : null;
    if (body?.token !== FIXTURE_RESET_TOKEN) {
      return invalid("auth.password_reset_invalid", "This link is no longer valid.");
    }
    if (`${body.password}`.length < 8) return tooShort();
    return json({ message: "Password changed." });
  }

  if (path === config.stepUpPasskeyOptionsPath) {
    if (!presents(init, FIXTURE_ACCESS_TOKEN, config.cookieNames.access)) {
      return refused("auth.missing_or_invalid_access_token");
    }
    return json({
      options: {
        challenge: "Zml4dHVyZS1zdGVwLXVw",
        rpId: "localhost",
        allowCredentials: [{ id: FIXTURE_SECOND_STEP.passkey, type: "public-key" }],
        userVerification: "preferred",
      },
      token: FIXTURE_PASSKEY_TOKEN,
    });
  }

  if (path === config.stepUpPath) {
    if (!presents(init, FIXTURE_ACCESS_TOKEN, config.cookieNames.access)) {
      return refused("auth.missing_or_invalid_access_token");
    }
    const body = typeof init.body === "string" ? safeParse(init.body) : null;
    const webauthn = body?.webauthn as
      { authToken?: unknown; response?: { id?: unknown } } | undefined;
    if (webauthn) {
      if (
        webauthn.authToken !== FIXTURE_PASSKEY_TOKEN ||
        webauthn.response?.id !== FIXTURE_SECOND_STEP.passkey
      ) {
        return invalid("security.passkey_invalid", "That passkey could not be checked.");
      }
      return json({ steppedUp: true, stepUpExpiresInSeconds: 600 }, 200, [stepUpHeader(config)]);
    }
    if (body?.password !== ACCEPTED.password) {
      return invalid("security.password_incorrect", "That password is not right.");
    }
    return json({ steppedUp: true, stepUpExpiresInSeconds: 600 }, 200, [stepUpHeader(config)]);
  }

  return null;
}

/**
 * The event stream of a backend where nothing happens. It never says it has subscribed,
 * so whoever listens goes on asking as if there were none.
 */
const quietStream = () =>
  new Response(
    new ReadableStream<Uint8Array>({
      start: (controller) => controller.enqueue(new TextEncoder().encode(": open\n\n")),
    }),
    { headers: { "content-type": "text/event-stream", "cache-control": "no-store" } },
  );

/**
 * One data call on its last hop, as `fetch` would make it: the shell's menu and
 * inbox and the screens from the fixtures, and anything else from wherever it was
 * going.
 *
 * What it reads is what the panel's server really sent, so the credential, the
 * language and the workspace reach it the way they reach a backend.
 */
export function fixtureFetch(config: BackendConfig, next: typeof fetch = fetch): typeof fetch {
  return async (input, init = {}) => {
    const headers = new Headers(init.headers);
    const language = headers.get("accept-language") ?? "en";
    const url = new URL(`${input instanceof Request ? input.url : input}`);
    const spec = {
      method: init.method ?? "GET",
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
    } as RequestSpec;
    const live = spec.path === subscribeRealtimeSse.path;
    // Whose call it is, before its body is read: a stream can be read once.
    const screens = isScreenCall(spec);
    if (!live && !screens && !answerShell(spec, language, unopened())) return next(input, init);

    const { access } = config.cookieNames;
    if (!presents(init, FIXTURE_ACCESS_TOKEN, access) && !firstPasswordToken(init, access)) {
      return refused("auth.missing_or_invalid_access_token");
    }
    if (live) return quietStream();
    const body = init.body ? safeParse(await new Response(init.body).text()) : undefined;
    const asked = { ...spec, body: body ?? undefined };
    const answer = screens
      ? createScreenFixtures()(asked, language)!
      : answerShell(asked, language, unopened())!;
    if (isFileAnswer(answer.body)) {
      const { blob, name } = answer.body;
      return new Response(blob, {
        headers: { "content-disposition": `attachment; filename="${name}"` },
      });
    }
    if (answer.status === 204) return new Response(null, { status: 204 });
    return json(answer.body, answer.status);
  };
}

/** The fixture workspaces as the backend lists them, and one that is suspended. */
const FIXTURE_MEMBERSHIPS = [
  ...FIXTURE_WORKSPACES.map(({ id, name }, index) => ({
    id: `org_${id}`,
    key: id,
    name,
    isRoot: index === 0,
    roleId: null,
    status: "ACTIVE",
  })),
  {
    id: "org_ws-closed",
    key: "ws-closed",
    name: "Closed",
    isRoot: false,
    roleId: null,
    status: "SUSPENDED",
  },
];

/** What the fixture operator may do there: less outside the default workspace. */
function fixtureAccess(requested: string | null): Response {
  const acting = FIXTURE_MEMBERSHIPS.find(
    ({ key, isRoot, status }) => status === "ACTIVE" && (requested ? key === requested : isRoot),
  );
  if (!acting) {
    const key = "authz.organization_unknown_or_not_a_member";
    return json({ error: { code: "FORBIDDEN", key, message: "Refused." } }, 403);
  }
  const { id, email, firstName, lastName, capabilities } = FIXTURE_OPERATOR;
  return json({
    id,
    email,
    firstName,
    lastName,
    capabilities: acting.isRoot ? capabilities : ["content:manage"],
    permissions: acting.isRoot
      ? [
          "content.*.*",
          "users.list",
          "currencies.*",
          "features.*",
          "divisions.*",
          "division_packs.*",
          "settings.*",
          "media.*",
          "private_links.create",
          "links.*",
          "content_types.*",
          "taxonomy.list",
          "taxonomy.view",
          "layout_templates.view",
          "membership_plans.list",
          "customer_groups.list",
          "specs.list",
          "translation_review.*",
          "terms_documents.*",
          "users.*",
          "roles.*",
          "security.*",
          "service_clients.*",
          "profile_fields.*",
          "organizations.*",
          "memberships.*",
          "taxonomy.*",
          "menus.*",
          "submissions.*",
          "forms.*",
          "layout_templates.*",
          "newsletter.*",
          "coupons.*",
          "broadcasts.*",
          "helpdesk_conversations.*",
          "helpdesk_moderation.*",
          "departments.*",
          "helpdesk_settings.*",
          "helpdesk_assignments.*",
          "ugc.*",
          "notifications.*",
          "inventory.*",
          "stocktake.*",
          "shipping.*",
          "tax.list",
          "forms.list",
          "specs.*",
          "content_types.list",
          "order_desk.*",
          "payments.*",
          "orders.*",
          "orders.reopen.create",
          "order_desk.*",
          "order_desk.payments.create",
          "order_workflow.*",
          "coupons.release.create",
          "tax.*",
          "realtime.*",
          "cases.*",
          "webhooks.*",
          "claims.*",
          "payment_methods.*",
          "collections.*",
          "membership_plans.*",
          "customer_groups.*",
          "coupons.*",
          "tax.*",
          "payments.*",
          "orders.*.*",
          "users.*.*",
          "wallet_top_up_products.*",
          "wallet_deposits.*",
          "export_destinations.*",
          "audit.*",
          "storage.*",
        ]
      : ["content.*.list:own"],
    organization: { id: acting.id, isRoot: acting.isRoot, key: acting.key, name: acting.name },
  });
}

/**
 * The sessions in which that operator has replaced it, by their token. On
 * `globalThis`, because the route and the page are separate bundles of the same
 * server and each would otherwise hold its own copy.
 */
const firstPassword = ((
  globalThis as { __fixtureFirstPassword?: { signIns: number; replaced: Set<string> } }
).__fixtureFirstPassword ??= { signIns: 0, replaced: new Set() });

/** The first-password session a call carries, if it carries one. */
function firstPasswordToken(init: RequestInit, cookieName: string): string | undefined {
  const cookie = new Headers(init.headers).get("cookie") ?? "";
  const prefix = `${cookieName}=${FIXTURE_FIRST_PASSWORD.accessToken}`;
  const found = cookie
    .split(/;\s*/)
    .find((part) => part === prefix || part.startsWith(`${prefix}-`));
  return found?.slice(cookieName.length + 1);
}

const firstPasswordOperator = (token: string) => ({
  ...FIXTURE_OPERATOR,
  email: FIXTURE_FIRST_PASSWORD.email,
  passwordChangeRequired: !firstPassword.replaced.has(token),
});

/** The password policy's refusal: always about `password`, whatever was sent. */
function tooShort(): Response {
  const message = FIXTURE_FIRST_PASSWORD.tooShort;
  return json(
    {
      error: {
        code: "VALIDATION_FAILED",
        key: "auth.password_too_short",
        message,
        details: { fields: { password: message } },
      },
    },
    422,
  );
}

function safeParse(input: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(input);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
