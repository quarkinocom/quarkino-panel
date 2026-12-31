/**
 * What the shell asks for before any screen does: the menu and the inbox.
 *
 * The menu is the backend's own, item for item — keys, icons, paths and both
 * languages' words — so a fixture run draws the sidebar an operator with every
 * module on would see. Only the counts are invented.
 *
 * The browser loads it on demand, by `src/config/backend.ts`, so a build that
 * talks to a backend does not carry it. The panel's server answers from it
 * through `fixtureFetch`.
 */
import type { operations } from "../generated/quarkino.ts";
import {
  getNavigation,
  listMyNotifications,
  markMyNotificationsRead,
  saveNavigationPreferences,
} from "../generated/quarkino-operations.ts";
import type { RawResponse, RequestSpec } from "../transport.ts";

type Navigation = operations["getNavigation"]["responses"][200]["content"]["application/json"];
type Inbox = operations["listMyNotifications"]["responses"][200]["content"]["application/json"];
type Marked =
  operations["markMyNotificationsRead"]["responses"][200]["content"]["application/json"];

type Row = [
  key: string,
  icon: string,
  path: string,
  en: string,
  fa: string,
  extra?: { creatable?: boolean; badge?: number },
];

const GROUPS: [key: string, icon: string, en: string, fa: string, items: Row[]][] = [
  [
    "overview",
    "layout-dashboard",
    "Overview",
    "نمای کلی",
    [["overview.dashboard", "gauge", "/", "Dashboard", "داشبورد"]],
  ],
  [
    "content",
    "file-text",
    "Content",
    "محتوا",
    [
      [
        "content.entries",
        "file-text",
        "/content/entries",
        "Entries",
        "نوشته‌ها",
        { creatable: true },
      ],
      ["content.types", "layers", "/content/types", "Content types", "انواع محتوا"],
      ["content.taxonomy", "tags", "/content/taxonomy", "Taxonomy", "طبقه‌بندی"],
      ["content.specs", "table", "/content/spec-forms", "Spec forms", "فرم‌های مشخصات"],
      ["content.media", "image", "/content/media", "Media", "رسانه"],
      ["content.menus", "menu", "/content/menus", "Menus", "منوها"],
      [
        "content.collections",
        "grid",
        "/content/collections",
        "Collections",
        "مجموعه‌ها",
        { creatable: true },
      ],
      [
        "content.layout_templates",
        "layout",
        "/content/layout-templates",
        "Layout templates",
        "قالب‌های چیدمان",
      ],
      ["content.translation", "languages", "/content/translation", "Translation", "ترجمه"],
      ["content.links", "link", "/content/links", "Links and redirects", "پیوندها و تغییرمسیرها"],
    ],
  ],
  [
    "commerce",
    "shopping-bag",
    "Commerce",
    "فروشگاه",
    [
      ["commerce.orders", "receipt", "/commerce/orders", "Orders", "سفارش‌ها", { badge: 12 }],
      [
        "commerce.payment_transactions",
        "credit-card",
        "/commerce/payment-transactions",
        "Payments to review",
        "پرداخت‌های در انتظار بررسی",
        { badge: 3 },
      ],
      ["commerce.reservations", "clock", "/commerce/reservations", "Reservations", "رزروها"],
      ["commerce.claims", "undo", "/commerce/claims", "Returns and claims", "مرجوعی‌ها و شکایت‌ها"],
      [
        "commerce.refund_attempts",
        "refresh",
        "/commerce/refund-attempts",
        "Refund attempts",
        "بازپرداخت‌های ناتمام",
      ],
      ["commerce.inventory", "boxes", "/commerce/inventory", "Inventory", "انبار"],
      [
        "commerce.stocktakes",
        "clipboard-check",
        "/commerce/stocktakes",
        "Stocktakes",
        "انبارگردانی",
        { creatable: true },
      ],
      ["commerce.shipping", "truck", "/commerce/shipping", "Shipping", "ارسال"],
      [
        "commerce.coupons",
        "ticket",
        "/commerce/coupons",
        "Coupons",
        "کدهای تخفیف",
        { creatable: true },
      ],
      [
        "commerce.campaigns",
        "megaphone",
        "/commerce/campaigns",
        "Campaigns",
        "کمپین‌ها",
        { creatable: true },
      ],
      ["commerce.wallets", "wallet", "/commerce/wallets", "Wallets", "کیف پول‌ها"],
      [
        "commerce.wallet_top_up_products",
        "wallet",
        "/commerce/wallet-top-up-products",
        "Top-up products",
        "بسته‌های شارژ",
      ],
      ["commerce.wallet_deposits", "download", "/commerce/wallet-deposits", "Deposits", "واریزها"],
      [
        "commerce.membership_plans",
        "badge",
        "/commerce/membership-plans",
        "Membership plans",
        "طرح‌های عضویت",
        { creatable: true },
      ],
      [
        "commerce.customer_groups",
        "users",
        "/commerce/customer-groups",
        "Customer groups and price lists",
        "گروه‌های مشتری و لیست قیمت",
      ],
      [
        "commerce.payment_methods",
        "wallet-cards",
        "/commerce/payment-methods",
        "Payment methods",
        "روش‌های پرداخت",
      ],
      ["commerce.tax", "percent", "/commerce/tax", "Tax", "مالیات"],
      [
        "commerce.order_workflow",
        "workflow",
        "/commerce/order-workflow",
        "Order workflow",
        "گردش‌کار سفارش",
      ],
    ],
  ],
  [
    "engagement",
    "inbox",
    "Engagement",
    "تعامل",
    [
      [
        "engagement.leads",
        "inbox",
        "/engagement/submissions",
        "Leads",
        "پیام‌های دریافتی",
        { badge: 5 },
      ],
      [
        "engagement.forms",
        "clipboard-list",
        "/engagement/forms",
        "Forms",
        "فرم‌ها",
        { creatable: true },
      ],
      [
        "engagement.helpdesk",
        "headset",
        "/engagement/helpdesk",
        "Helpdesk",
        "پشتیبانی",
        { creatable: true },
      ],
      [
        "engagement.helpdesk_settings",
        "settings",
        "/engagement/helpdesk/settings",
        "Helpdesk settings",
        "تنظیمات پشتیبانی",
      ],
      ["engagement.newsletter", "mail", "/engagement/newsletter", "Newsletter", "خبرنامه"],
      ["engagement.cases", "folder-open", "/engagement/cases", "Cases", "پرونده‌ها", { badge: 3 }],
      [
        "engagement.case_documents",
        "file-check",
        "/engagement/cases/documents",
        "Document reviews",
        "بررسی مدارک",
        { badge: 1 },
      ],
      [
        "engagement.ugc",
        "message-square",
        "/engagement/ugc",
        "Reviews & comments",
        "دیدگاه‌ها",
        { badge: 8 },
      ],
      [
        "engagement.ugc_reported",
        "flag",
        "/engagement/ugc/reported",
        "Reported UGC",
        "دیدگاه‌های گزارش‌شده",
        { badge: 0 },
      ],
      [
        "system.broadcasts",
        "send",
        "/engagement/broadcasts",
        "Broadcasts",
        "پیام‌های انبوه",
        { creatable: true },
      ],
    ],
  ],
  [
    "people",
    "users",
    "People",
    "افراد",
    [
      ["people.users", "users", "/people/users", "Users", "کاربران", { creatable: true }],
      ["people.people", "users", "/people/people", "People", "افراد"],
      ["people.roles", "shield-check", "/people/roles", "Roles", "نقش‌ها", { creatable: true }],
      [
        "people.organizations",
        "building",
        "/people/organizations",
        "Organisations",
        "سازمان‌ها",
        { creatable: true },
      ],
      [
        "people.profile_fields",
        "id-card",
        "/people/profile-fields",
        "Profile fields",
        "فیلدهای پروفایل",
      ],
    ],
  ],
  [
    "data",
    "database",
    "Data",
    "داده",
    [
      ["data.reports", "bar-chart", "/data/reports", "Reports", "گزارش‌ها"],
      ["data.exports", "download", "/data/exports", "Exports", "خروجی‌ها"],
      ["data.imports", "upload", "/data/imports", "Imports", "ورودی‌ها"],
      [
        "data.export_destinations",
        "cloud",
        "/data/export-destinations",
        "Export destinations",
        "مقصدهای خروجی",
      ],
    ],
  ],
  [
    "system",
    "settings",
    "System",
    "سیستم",
    [
      ["system.settings", "settings", "/system/settings", "Settings", "تنظیمات"],
      ["system.features", "toggle", "/system/features", "Features", "قابلیت‌ها"],
      ["system.currencies", "coins", "/system/currencies", "Currencies", "ارزها"],
      [
        "system.divisions",
        "map",
        "/system/divisions",
        "Countries and provinces",
        "کشورها و استان‌ها",
      ],
      [
        "system.upload_policies",
        "upload",
        "/system/upload-policies",
        "Upload policies",
        "سیاست‌های بارگذاری",
      ],
      ["system.storage", "database", "/system/storage", "Storage", "ذخیره‌سازی"],
      [
        "system.notifications",
        "bell",
        "/system/notifications",
        "Notifications",
        "اعلان‌ها",
        { badge: 2 },
      ],
      ["system.security", "shield", "/system/security", "Security", "امنیت"],
      ["system.documents", "file-check", "/system/documents", "Documents", "اسناد حقوقی"],
      ["system.audit", "history", "/system/audit", "Audit log", "گزارش رویدادها"],
      [
        "system.service_clients",
        "key",
        "/system/service-clients",
        "Service clients",
        "کلاینت‌های سرویس",
      ],
      ["system.webhooks", "webhook", "/system/webhooks", "Webhooks", "وب‌هوک‌ها"],
      ["system.retention", "archive", "/system/retention", "Data retention", "نگه‌داری داده"],
      ["system.realtime", "activity", "/system/realtime", "Live connections", "اتصال‌های زنده"],
      ["system.instance", "settings", "/system/instance", "Instance", "سامانه"],
      ["system.languages", "languages", "/system/languages", "Languages", "زبان‌ها"],
      ["system.messages", "message-square", "/system/messages", "Messages", "پیام‌ها"],
    ],
  ],
];

/** What this operator pinned. The backend moves these out of their own groups. */
const PINNED = ["commerce.orders", "content.entries", "people.users"];

/** What this process has pinned since it started, the way the server keeps it. */
let pinnedNow: string[] = [...PINNED];

export function fixtureNavigation(locale: string): Navigation {
  const say = (en: string, fa: string) => (locale.startsWith("fa") ? fa : en);
  const item = ([key, icon, path, en, fa, extra]: Row) => ({
    key,
    label: say(en, fa),
    icon,
    path,
    creatable: extra?.creatable ?? false,
    readOnly: false,
    ...(extra?.badge === undefined ? {} : { badge: extra.badge }),
  });
  const rows = GROUPS.flatMap(([, , , , items]) => items);

  return {
    groups: [
      // As the server does: no group at all while nothing is pinned.
      ...(pinnedNow.length === 0
        ? []
        : [
            {
              key: "pinned",
              label: say("Pinned", "سنجاق‌شده"),
              icon: "star",
              items: pinnedNow.flatMap((key) => {
                const row = rows.find((one) => one[0] === key);
                return row ? [item(row)] : [];
              }),
            },
          ]),
      ...GROUPS.map(([key, icon, en, fa, items]) => ({
        key,
        label: say(en, fa),
        icon,
        items: items.filter((row) => !pinnedNow.includes(row[0])).map(item),
      })),
    ],
    quickCreate: rows
      .filter((row) => row[5]?.creatable)
      .map((row) => {
        const { key, label, icon, path } = item(row);
        return { key, label, icon, path };
      }),
  };
}

/** Minutes ago, by the clock the page is on, so the newest is always new. */
const NOTICES: [id: string, kind: string, minutes: number, en: string, fa: string][] = [
  ["n1", "order.placed", 10, "New order QK-10482", "سفارش جدید QK-10482"],
  [
    "n2",
    "case.assigned",
    125,
    "Case CS-2291 was assigned to you",
    "پروندهٔ CS-2291 به شما ارجاع شد",
  ],
  ["n3", "export.ready", 60 * 26, "The “Users” export is ready", "خروجی «کاربران» آماده است"],
];

export const unopened = () => new Set<string>(["n3"]);

/** What this browser has read, until it reloads. */
const remembered = unopened();

function fixtureInbox(locale: string, read: ReadonlySet<string>): Inbox {
  const notifications = NOTICES.map(([id, kind, minutes, en, fa]) => ({
    id,
    kind,
    title: locale.startsWith("fa") ? fa : en,
    read: read.has(id),
    createdAt: new Date(Date.now() - minutes * 60_000).toISOString(),
  }));
  return {
    notifications,
    unreadCount: notifications.filter((notice) => !notice.read).length,
    total: notifications.length,
    page: 1,
    pageSize: 20,
  };
}

const ok = (body: unknown): RawResponse => ({ ok: true, status: 200, body });

/**
 * The answer, or `null` for a path that is not the shell's.
 *
 * `read` is whose memory a notice read goes into. The panel's server passes a
 * fresh one per call: it is one process for every page, and a count that
 * depended on who had opened the bell before would differ between two runs.
 */
export function answerShell(
  spec: RequestSpec,
  locale: string,
  read: Set<string> = remembered,
): RawResponse | null {
  // Next drops a trailing slash on the way in, and the contract's paths have one.
  const bare = (method: string, path: string) => `${method} ${path.replace(/\/$/, "")}`;
  const asked = bare(spec.method ?? "GET", spec.path);
  if (asked === bare(getNavigation.method, getNavigation.path)) {
    return ok(fixtureNavigation(locale));
  }
  if (asked === bare(listMyNotifications.method, listMyNotifications.path)) {
    return ok(fixtureInbox(locale, read));
  }
  if (asked === bare(markMyNotificationsRead.method, markMyNotificationsRead.path)) {
    const ids = (spec.body as { ids?: string[] } | undefined)?.ids ?? NOTICES.map(([id]) => id);
    ids.forEach((id) => read.add(id));
    return ok({ unreadCount: fixtureInbox(locale, read).unreadCount } satisfies Marked);
  }
  if (asked === bare(saveNavigationPreferences.method, saveNavigationPreferences.path)) {
    const known = new Set(GROUPS.flatMap(([, , , , items]) => items.map(([key]) => key)));
    const pinned = (spec.body as { pinned?: string[] } | undefined)?.pinned ?? [];
    pinnedNow = pinned.filter((key) => known.has(key));
    return ok(fixtureNavigation(locale));
  }
  return null;
}
