/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  createRedirect,
  createShortLink,
  deleteRedirect,
  deleteShortLink,
  dismissNotFoundUrl,
  getLinkCheck,
  getRedirect,
  getShortLink,
  getShortLinkQrCode,
  listContentTypes,
  listEntries,
  listLinkCheckResults,
  listLinkChecks,
  listNotFoundUrls,
  listRedirects,
  listShortLinkClicks,
  listShortLinks,
  redirectNotFoundUrl,
  restoreNotFoundUrl,
  runReport,
  startLinkCheck,
  updateRedirect,
  updateShortLink,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "links",
  nav: "content.links",
  title: "title",
  operations: [
    createRedirect,
    createShortLink,
    deleteRedirect,
    deleteShortLink,
    dismissNotFoundUrl,
    getLinkCheck,
    getRedirect,
    getShortLink,
    getShortLinkQrCode,
    listContentTypes,
    listEntries,
    listLinkCheckResults,
    listLinkChecks,
    listNotFoundUrls,
    listRedirects,
    listShortLinkClicks,
    listShortLinks,
    redirectNotFoundUrl,
    restoreNotFoundUrl,
    runReport,
    startLinkCheck,
    updateRedirect,
    updateShortLink,
  ],
  views: {
    redirects: {
      kind: "list",
      title: "views.redirects.title",
      path: "/content/links",
      actions: [
        {
          id: "broken-addresses",
          label: "views.redirects.actions.broken-addresses.label",
          icon: "alert",
          operation: listNotFoundUrls,
          to: "view:notFound",
        },
        {
          id: "link-checks",
          label: "views.redirects.actions.link-checks.label",
          icon: "activity",
          operation: listLinkChecks,
          to: "view:checks",
        },
        {
          id: "short-links",
          label: "views.redirects.actions.short-links.label",
          icon: "link",
          operation: listShortLinks,
          to: "view:shortLinks",
        },
        {
          id: "new-redirect",
          label: "views.redirects.actions.new-redirect.label",
          icon: "plus",
          primary: true,
          operation: createRedirect,
          to: "view:redirectForm",
        },
      ],
      search: "views.redirects.search",
      filters: [
        {
          id: "status",
          label: "views.redirects.filters.status.label",
        },
        {
          id: "provenance",
          label: "views.redirects.filters.provenance.label",
        },
        {
          id: "match",
          label: "views.redirects.filters.match.label",
        },
        {
          id: "created",
          label: "views.redirects.filters.created.label",
        },
      ],
      columns: [
        {
          id: "src",
          label: "views.redirects.columns.src.label",
          kind: "code",
        },
        {
          id: "tgt",
          label: "views.redirects.columns.tgt.label",
          kind: "code",
        },
        {
          id: "code",
          label: "views.redirects.columns.code.label",
          kind: "chip",
        },
        {
          id: "kind",
          label: "views.redirects.columns.kind.label",
          kind: "chips",
        },
        {
          id: "hits",
          label: "views.redirects.columns.hits.label",
          kind: "num",
        },
        {
          id: "on",
          label: "views.redirects.columns.on.label",
          kind: "toggle",
        },
        {
          id: "by",
          label: "views.redirects.columns.by.label",
          kind: "person",
        },
      ],
      card: {
        title: "src",
        sub: "tgt",
        chips: ["code"],
        meta: ["hits"],
      },
      rowActions: [
        {
          id: "open",
          label: "views.redirects.rowActions.open.label",
          icon: "eye",
          operation: getRedirect,
          to: "view:redirect",
        },
        {
          id: "edit",
          label: "views.redirects.rowActions.edit.label",
          icon: "edit",
          operation: updateRedirect,
          to: "view:redirectEdit",
        },
        {
          id: "resume",
          label: "views.redirects.rowActions.resume.label",
          icon: "play",
          operation: updateRedirect,
          toast: "views.redirects.rowActions.resume.toast",
        },
        {
          id: "pause",
          label: "views.redirects.rowActions.pause.label",
          icon: "pause",
          operation: updateRedirect,
          toast: "views.redirects.rowActions.pause.toast",
        },
        {
          id: "delete",
          label: "views.redirects.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteRedirect,
          to: "dialog:deleteRedirect",
        },
        {
          id: "delete-2",
          label: "views.redirects.rowActions.delete-2.label",
          icon: "trash",
          tone: "danger",
          operation: deleteRedirect,
          to: "dialog:deleteAddressRule",
        },
        {
          id: "delete-the-rule",
          label: "views.redirects.rowActions.delete-the-rule.label",
          icon: "trash",
          tone: "danger",
          operation: deleteRedirect,
          to: "dialog:deleteAddressRule",
        },
      ],
      open: "view:redirect",
      empty: {
        title: "views.redirects.empty.title",
        body: "views.redirects.empty.body",
        icon: "link",
        action: {
          id: "new-redirect",
          label: "views.redirects.empty.action.label",
          icon: "plus",
          to: "view:redirectForm",
        },
      },
    },
    redirect: {
      kind: "detail",
      title: "views.redirect.title",
      path: "/content/links/redirects/[id]",
      back: "redirects",
      actions: [
        {
          id: "pause",
          label: "views.redirect.actions.pause.label",
          icon: "pause",
          operation: updateRedirect,
          toast: "views.redirect.actions.pause.toast",
        },
        {
          id: "resume",
          label: "views.redirect.actions.resume.label",
          icon: "play",
          operation: updateRedirect,
          toast: "views.redirect.actions.resume.toast",
        },
        {
          id: "edit",
          label: "views.redirect.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateRedirect,
          to: "view:redirectEdit",
        },
      ],
      more: [
        {
          id: "delete",
          label: "views.redirect.more.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteRedirect,
          to: "dialog:deleteRedirect",
        },
        {
          id: "delete-the-rule",
          label: "views.redirect.more.delete-the-rule.label",
          icon: "trash",
          tone: "danger",
          operation: deleteRedirect,
          to: "dialog:deleteAddressRule",
        },
      ],
      callout: {
        id: "callout",
        type: "callout",
        title: "views.redirect.callout.title",
        tone: "info",
        body: "views.redirect.callout.body",
      },
      tabs: [
        {
          id: "rule",
          label: "views.redirect.tabs.rule.label",
          main: [
            {
              id: "fields",
              type: "fields",
              rows: [
                {
                  id: "from",
                  label: "views.redirect.tabs.rule.main.fields.rows.from.label",
                  kind: "code",
                },
                {
                  id: "to",
                  label: "views.redirect.tabs.rule.main.fields.rows.to.label",
                  kind: "code",
                },
                {
                  id: "code",
                  label: "views.redirect.tabs.rule.main.fields.rows.code.label",
                  kind: "text",
                },
                {
                  id: "match",
                  label: "views.redirect.tabs.rule.main.fields.rows.match.label",
                  kind: "text",
                },
                {
                  id: "target-kind",
                  label: "views.redirect.tabs.rule.main.fields.rows.target-kind.label",
                  kind: "text",
                },
                {
                  id: "provenance",
                  label: "views.redirect.tabs.rule.main.fields.rows.provenance.label",
                  kind: "text",
                },
                {
                  id: "hits",
                  label: "views.redirect.tabs.rule.main.fields.rows.hits.label",
                  kind: "text",
                },
                {
                  id: "note",
                  label: "views.redirect.tabs.rule.main.fields.rows.note.label",
                  kind: "text",
                },
              ],
            },
          ],
          side: [
            {
              id: "this-rule-follows-the-page-address-of-product",
              type: "callout",
              title:
                "views.redirect.tabs.rule.side.this-rule-follows-the-page-address-of-product.title",
              tone: "info",
              body: "views.redirect.tabs.rule.side.this-rule-follows-the-page-address-of-product.body",
              action: {
                id: "open-the-type-product",
                label:
                  "views.redirect.tabs.rule.side.this-rule-follows-the-page-address-of-product.action.label",
                icon: "external",
              },
            },
            {
              id: "hand-made-rules-come-first",
              type: "callout",
              title: "views.redirect.tabs.rule.side.hand-made-rules-come-first.title",
              tone: "info",
              body: "views.redirect.tabs.rule.side.hand-made-rules-come-first.body",
            },
            {
              id: "hit-count",
              type: "callout",
              title: "views.redirect.tabs.rule.side.hit-count.title",
              tone: "info",
              body: "views.redirect.tabs.rule.side.hit-count.body",
            },
          ],
        },
      ],
    },
    redirectForm: {
      kind: "form",
      title: "views.redirectForm.title",
      subtitle: "views.redirectForm.subtitle",
      path: "/content/links/redirects/new",
      back: "redirects",
      sections: [
        {
          id: "from",
          title: "views.redirectForm.sections.from.title",
          fields: [
            {
              id: "matchKind",
              label: "views.redirectForm.sections.from.fields.matchKind.label",
              kind: "radio",
              options: [
                {
                  id: "one-address",
                  label:
                    "views.redirectForm.sections.from.fields.matchKind.options.one-address.label",
                  description:
                    "views.redirectForm.sections.from.fields.matchKind.options.one-address.description",
                },
                {
                  id: "pattern",
                  label: "views.redirectForm.sections.from.fields.matchKind.options.pattern.label",
                  description:
                    "views.redirectForm.sections.from.fields.matchKind.options.pattern.description",
                },
              ],
            },
            {
              id: "sourcePath",
              label: "views.redirectForm.sections.from.fields.sourcePath.label",
              kind: "text",
              required: true,
              ltr: true,
              help: "views.redirectForm.sections.from.fields.sourcePath.help",
            },
            {
              id: "sortOrder",
              label: "views.redirectForm.sections.from.fields.sortOrder.label",
              kind: "number",
              width: "half",
              help: "views.redirectForm.sections.from.fields.sortOrder.help",
            },
          ],
        },
        {
          id: "to",
          title: "views.redirectForm.sections.to.title",
          fields: [
            {
              id: "target",
              label: "views.redirectForm.sections.to.fields.target.label",
              kind: "text",
              required: true,
              ltr: true,
              help: "views.redirectForm.sections.to.fields.target.help",
            },
            {
              id: "statusCode",
              label: "views.redirectForm.sections.to.fields.statusCode.label",
              kind: "radio",
              options: [
                {
                  id: "301-permanent",
                  label:
                    "views.redirectForm.sections.to.fields.statusCode.options.301-permanent.label",
                  description:
                    "views.redirectForm.sections.to.fields.statusCode.options.301-permanent.description",
                },
                {
                  id: "302-temporary",
                  label:
                    "views.redirectForm.sections.to.fields.statusCode.options.302-temporary.label",
                  description:
                    "views.redirectForm.sections.to.fields.statusCode.options.302-temporary.description",
                },
              ],
            },
            {
              id: "enabled",
              label: "views.redirectForm.sections.to.fields.enabled.label",
              kind: "toggle",
            },
            {
              id: "note",
              label: "views.redirectForm.sections.to.fields.note.label",
              kind: "textarea",
              placeholder: "views.redirectForm.sections.to.fields.note.placeholder",
            },
          ],
        },
      ],
      side: [
        {
          id: "outside-sites",
          type: "callout",
          title: "views.redirectForm.side.outside-sites.title",
          tone: "info",
          body: "views.redirectForm.side.outside-sites.body",
        },
        {
          id: "callout",
          type: "callout",
          tone: "warning",
          body: "views.redirectForm.side.callout.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.redirectForm.submit.label",
        operation: createRedirect,
        toast: "views.redirectForm.submit.toast",
      },
    },
    redirectEdit: {
      kind: "form",
      title: "views.redirectEdit.title",
      path: "/content/links/redirects/[id]/edit",
      back: "redirect",
      sections: [
        {
          id: "rule",
          title: "views.redirectEdit.sections.rule.title",
          fields: [
            {
              id: "covers",
              label: "views.redirectEdit.sections.rule.fields.covers.label",
              kind: "readonly",
              help: "views.redirectEdit.sections.rule.fields.covers.help",
            },
            {
              id: "sourcePath",
              label: "views.redirectEdit.sections.rule.fields.sourcePath.label",
              kind: "text",
              ltr: true,
            },
            {
              id: "matchKind",
              label: "views.redirectEdit.sections.rule.fields.matchKind.label",
              kind: "select",
              width: "half",
              options: [
                {
                  id: "one-address",
                  label:
                    "views.redirectEdit.sections.rule.fields.matchKind.options.one-address.label",
                },
                {
                  id: "pattern",
                  label: "views.redirectEdit.sections.rule.fields.matchKind.options.pattern.label",
                },
              ],
            },
            {
              id: "sortOrder",
              label: "views.redirectEdit.sections.rule.fields.sortOrder.label",
              kind: "number",
              width: "half",
              help: "views.redirectEdit.sections.rule.fields.sortOrder.help",
            },
            {
              id: "target",
              label: "views.redirectEdit.sections.rule.fields.target.label",
              kind: "text",
              ltr: true,
            },
            {
              id: "statusCode",
              label: "views.redirectEdit.sections.rule.fields.statusCode.label",
              kind: "select",
              width: "half",
              options: [
                {
                  id: "301-permanent",
                  label:
                    "views.redirectEdit.sections.rule.fields.statusCode.options.301-permanent.label",
                },
                {
                  id: "302-temporary",
                  label:
                    "views.redirectEdit.sections.rule.fields.statusCode.options.302-temporary.label",
                },
              ],
            },
            {
              id: "enabled",
              label: "views.redirectEdit.sections.rule.fields.enabled.label",
              kind: "toggle",
              width: "half",
            },
            {
              id: "note",
              label: "views.redirectEdit.sections.rule.fields.note.label",
              kind: "textarea",
            },
          ],
        },
      ],
      side: [
        {
          id: "callout",
          type: "callout",
          tone: "info",
          body: "views.redirectEdit.side.callout.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.redirectEdit.submit.label",
        operation: updateRedirect,
        toast: "views.redirectEdit.submit.toast",
      },
    },
    notFound: {
      kind: "list",
      title: "views.notFound.title",
      path: "/content/links/not-found",
      back: "redirects",
      search: "views.notFound.search",
      filters: [
        {
          id: "status",
          label: "views.notFound.filters.status.label",
        },
        {
          id: "first-seen",
          label: "views.notFound.filters.first-seen.label",
        },
      ],
      columns: [
        {
          id: "path",
          label: "views.notFound.columns.path.label",
          kind: "code",
        },
        {
          id: "hits",
          label: "views.notFound.columns.hits.label",
          kind: "num",
        },
        {
          id: "ref",
          label: "views.notFound.columns.ref.label",
          kind: "code",
        },
        {
          id: "first",
          label: "views.notFound.columns.first.label",
          kind: "date",
        },
        {
          id: "last",
          label: "views.notFound.columns.last.label",
          kind: "date",
        },
      ],
      card: {
        title: "path",
        meta: ["last"],
        end: "hits",
      },
      rowActions: [
        {
          id: "redirect-to",
          label: "views.notFound.rowActions.redirect-to.label",
          icon: "external",
          operation: redirectNotFoundUrl,
          to: "dialog:nfRedirect",
        },
        {
          id: "not-ours",
          label: "views.notFound.rowActions.not-ours.label",
          icon: "eyeOff",
          operation: dismissNotFoundUrl,
          toast: "views.notFound.rowActions.not-ours.toast",
        },
        {
          id: "put-back-in-the-queue",
          label: "views.notFound.rowActions.put-back-in-the-queue.label",
          icon: "undo",
          operation: restoreNotFoundUrl,
          toast: "views.notFound.rowActions.put-back-in-the-queue.toast",
        },
      ],
      open: "dialog:nfRedirect",
      empty: {
        title: "views.notFound.empty.title",
        body: "views.notFound.empty.body",
        icon: "check",
      },
    },
    checks: {
      kind: "list",
      title: "views.checks.title",
      path: "/content/links/checks",
      back: "redirects",
      actions: [
        {
          id: "check-now",
          label: "views.checks.actions.check-now.label",
          icon: "play",
          primary: true,
          operation: startLinkCheck,
          to: "dialog:startCheck",
        },
      ],
      columns: [
        {
          id: "when",
          label: "views.checks.columns.when.label",
          kind: "date",
        },
        {
          id: "s",
          label: "views.checks.columns.s.label",
          kind: "chip",
        },
        {
          id: "n",
          label: "views.checks.columns.n.label",
          kind: "num",
        },
        {
          id: "b",
          label: "views.checks.columns.b.label",
          kind: "num",
        },
        {
          id: "r",
          label: "views.checks.columns.r.label",
          kind: "num",
        },
        {
          id: "i",
          label: "views.checks.columns.i.label",
          kind: "num",
        },
      ],
      card: {
        title: "when",
        chips: ["s"],
        end: "b",
      },
      rowActions: [
        {
          id: "open",
          label: "views.checks.rowActions.open.label",
          icon: "eye",
          operation: getLinkCheck,
          to: "view:check",
        },
      ],
      open: "view:check",
      empty: {
        title: "views.checks.empty.title",
        body: "views.checks.empty.body",
        icon: "activity",
        action: {
          id: "check-now",
          label: "views.checks.empty.action.label",
          icon: "play",
          to: "dialog:startCheck",
        },
      },
    },
    check: {
      kind: "detail",
      title: "views.check.title",
      path: "/content/links/checks/[id]",
      back: "checks",
      actions: [
        {
          id: "new-check",
          label: "views.check.actions.new-check.label",
          icon: "play",
          primary: true,
          operation: startLinkCheck,
          to: "dialog:startCheck",
        },
      ],
      tabs: [
        {
          id: "broken",
          label: "views.check.tabs.broken.label",
          main: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "reachable",
                  label: "views.check.tabs.broken.main.stats.items.reachable.label",
                  kind: "text",
                },
                {
                  id: "broken",
                  label: "views.check.tabs.broken.main.stats.items.broken.label",
                  kind: "text",
                },
                {
                  id: "refused",
                  label: "views.check.tabs.broken.main.stats.items.refused.label",
                  kind: "text",
                },
                {
                  id: "internal",
                  label: "views.check.tabs.broken.main.stats.items.internal.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "broken-links",
              type: "table",
              title: "views.check.tabs.broken.main.broken-links.title",
              note: "views.check.tabs.broken.main.broken-links.note",
              columns: [
                {
                  id: "u",
                  label: "views.check.tabs.broken.main.broken-links.columns.u.label",
                  kind: "code",
                },
                {
                  id: "c",
                  label: "views.check.tabs.broken.main.broken-links.columns.c.label",
                  kind: "chip",
                },
                {
                  id: "e",
                  label: "views.check.tabs.broken.main.broken-links.columns.e.label",
                  kind: "text",
                },
                {
                  id: "t",
                  label: "views.check.tabs.broken.main.broken-links.columns.t.label",
                  kind: "date",
                },
              ],
              rowActions: [
                {
                  id: "open-the-entry",
                  label:
                    "views.check.tabs.broken.main.broken-links.rowActions.open-the-entry.label",
                  icon: "external",
                },
                {
                  id: "open-the-address",
                  label:
                    "views.check.tabs.broken.main.broken-links.rowActions.open-the-address.label",
                  icon: "external",
                },
              ],
            },
          ],
          side: [
            {
              id: "what-was-read",
              type: "callout",
              title: "views.check.tabs.broken.side.what-was-read.title",
              tone: "info",
              body: "views.check.tabs.broken.side.what-was-read.body",
            },
          ],
        },
        {
          id: "all",
          label: "views.check.tabs.all.label",
          main: [
            {
              id: "table",
              type: "table",
              columns: [
                {
                  id: "u",
                  label: "views.check.tabs.all.main.table.columns.u.label",
                  kind: "code",
                },
                {
                  id: "o",
                  label: "views.check.tabs.all.main.table.columns.o.label",
                  kind: "chip",
                },
              ],
            },
          ],
        },
      ],
    },
    shortLinks: {
      kind: "list",
      title: "views.shortLinks.title",
      path: "/content/links/short",
      back: "redirects",
      actions: [
        {
          id: "new-short-link",
          label: "views.shortLinks.actions.new-short-link.label",
          icon: "plus",
          primary: true,
          operation: createShortLink,
          to: "view:shortLinkForm",
        },
      ],
      search: "views.shortLinks.search",
      filters: [
        {
          id: "status",
          label: "views.shortLinks.filters.status.label",
        },
      ],
      columns: [
        {
          id: "key",
          label: "views.shortLinks.columns.key.label",
          kind: "code",
        },
        {
          id: "tgt",
          label: "views.shortLinks.columns.tgt.label",
          kind: "text",
        },
        {
          id: "s",
          label: "views.shortLinks.columns.s.label",
          kind: "chip",
        },
        {
          id: "c",
          label: "views.shortLinks.columns.c.label",
          kind: "num",
        },
        {
          id: "x",
          label: "views.shortLinks.columns.x.label",
          kind: "date",
        },
        {
          id: "on",
          label: "views.shortLinks.columns.on.label",
          kind: "toggle",
        },
      ],
      card: {
        title: "key",
        sub: "tgt",
        chips: ["s"],
        end: "c",
      },
      rowActions: [
        {
          id: "open",
          label: "views.shortLinks.rowActions.open.label",
          icon: "eye",
          operation: getShortLink,
          to: "view:shortLink",
        },
        {
          id: "qr-code",
          label: "views.shortLinks.rowActions.qr-code.label",
          icon: "grid",
          operation: getShortLinkQrCode,
          to: "dialog:qr",
        },
        {
          id: "pause",
          label: "views.shortLinks.rowActions.pause.label",
          icon: "pause",
          operation: updateShortLink,
          toast: "views.shortLinks.rowActions.pause.toast",
        },
        {
          id: "resume",
          label: "views.shortLinks.rowActions.resume.label",
          icon: "play",
          operation: updateShortLink,
          toast: "views.shortLinks.rowActions.resume.toast",
        },
        {
          id: "delete",
          label: "views.shortLinks.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteShortLink,
          to: "dialog:deleteShort",
        },
      ],
      open: "view:shortLink",
      empty: {
        title: "views.shortLinks.empty.title",
        body: "views.shortLinks.empty.body",
        icon: "link",
        action: {
          id: "new-short-link",
          label: "views.shortLinks.empty.action.label",
          icon: "plus",
          to: "view:shortLinkForm",
        },
      },
    },
    shortLink: {
      kind: "detail",
      title: "views.shortLink.title",
      path: "/content/links/short/[id]",
      back: "shortLinks",
      actions: [
        {
          id: "qr-code",
          label: "views.shortLink.actions.qr-code.label",
          icon: "grid",
          operation: getShortLinkQrCode,
          to: "dialog:qr",
        },
        {
          id: "edit",
          label: "views.shortLink.actions.edit.label",
          icon: "edit",
          primary: true,
          operation: updateShortLink,
          to: "view:shortLinkEdit",
        },
      ],
      more: [
        {
          id: "pause",
          label: "views.shortLink.more.pause.label",
          icon: "pause",
          operation: updateShortLink,
          toast: "views.shortLink.more.pause.toast",
        },
        {
          id: "resume",
          label: "views.shortLink.more.resume.label",
          icon: "play",
          operation: updateShortLink,
          toast: "views.shortLink.more.resume.toast",
        },
        {
          id: "delete",
          label: "views.shortLink.more.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteShortLink,
          to: "dialog:deleteShort",
        },
      ],
      tabs: [
        {
          id: "clicks",
          label: "views.shortLink.tabs.clicks.label",
          main: [
            {
              id: "clicks-per-day-last-30-days",
              type: "custom",
              design: "chart",
              title: "views.shortLink.tabs.clicks.main.clicks-per-day-last-30-days.title",
              note: "views.shortLink.tabs.clicks.main.clicks-per-day-last-30-days.note",
            },
            {
              id: "campaigns",
              type: "custom",
              design: "bars",
              title: "views.shortLink.tabs.clicks.main.campaigns.title",
              actions: [
                {
                  id: "refresh",
                  label: "views.shortLink.tabs.clicks.main.campaigns.actions.refresh.label",
                  icon: "refresh",
                  operation: runReport,
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "info",
              body: "views.shortLink.tabs.clicks.main.callout.body",
            },
          ],
          side: [
            {
              id: "link",
              type: "fields",
              title: "views.shortLink.tabs.clicks.side.link.title",
              rows: [
                {
                  id: "address",
                  label: "views.shortLink.tabs.clicks.side.link.rows.address.label",
                  kind: "code",
                },
                {
                  id: "target",
                  label: "views.shortLink.tabs.clicks.side.link.rows.target.label",
                  kind: "text",
                },
                {
                  id: "expires",
                  label: "views.shortLink.tabs.clicks.side.link.rows.expires.label",
                  kind: "text",
                },
                {
                  id: "note",
                  label: "views.shortLink.tabs.clicks.side.link.rows.note.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "callout",
              type: "callout",
              tone: "warning",
              body: "views.shortLink.tabs.clicks.side.callout.body",
            },
          ],
        },
      ],
    },
    shortLinkForm: {
      kind: "form",
      title: "views.shortLinkForm.title",
      path: "/content/links/short/new",
      back: "shortLinks",
      sections: [
        {
          id: "target",
          title: "views.shortLinkForm.sections.target.title",
          fields: [
            {
              id: "targetType",
              label: "views.shortLinkForm.sections.target.fields.targetType.label",
              kind: "radio",
              options: [
                {
                  id: "an-entry-of-the-site",
                  label:
                    "views.shortLinkForm.sections.target.fields.targetType.options.an-entry-of-the-site.label",
                  description:
                    "views.shortLinkForm.sections.target.fields.targetType.options.an-entry-of-the-site.description",
                },
                {
                  id: "an-address",
                  label:
                    "views.shortLinkForm.sections.target.fields.targetType.options.an-address.label",
                  description:
                    "views.shortLinkForm.sections.target.fields.targetType.options.an-address.description",
                },
              ],
            },
            {
              id: "targetEntryId",
              label: "views.shortLinkForm.sections.target.fields.targetEntryId.label",
              kind: "select",
              required: true,
              help: "views.shortLinkForm.sections.target.fields.targetEntryId.help",
            },
            {
              id: "targetUrl",
              label: "views.shortLinkForm.sections.target.fields.targetUrl.label",
              kind: "text",
              ltr: true,
              help: "views.shortLinkForm.sections.target.fields.targetUrl.help",
            },
          ],
        },
        {
          id: "key",
          title: "views.shortLinkForm.sections.key.title",
          fields: [
            {
              id: "key",
              label: "views.shortLinkForm.sections.key.fields.key.label",
              kind: "slug",
              ltr: true,
              prefix: "/s/",
              help: "views.shortLinkForm.sections.key.fields.key.help",
            },
          ],
        },
        {
          id: "time-and-note",
          title: "views.shortLinkForm.sections.time-and-note.title",
          fields: [
            {
              id: "expiresAt",
              label: "views.shortLinkForm.sections.time-and-note.fields.expiresAt.label",
              kind: "datetime",
              width: "half",
            },
            {
              id: "enabled",
              label: "views.shortLinkForm.sections.time-and-note.fields.enabled.label",
              kind: "toggle",
              width: "half",
            },
            {
              id: "note",
              label: "views.shortLinkForm.sections.time-and-note.fields.note.label",
              kind: "textarea",
            },
          ],
        },
      ],
      side: [
        {
          id: "callout",
          type: "callout",
          tone: "info",
          body: "views.shortLinkForm.side.callout.body",
        },
        {
          id: "if-the-key-is-taken",
          type: "callout",
          title: "views.shortLinkForm.side.if-the-key-is-taken.title",
          tone: "info",
          body: "views.shortLinkForm.side.if-the-key-is-taken.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.shortLinkForm.submit.label",
        operation: createShortLink,
        toast: "views.shortLinkForm.submit.toast",
      },
    },
    shortLinkEdit: {
      kind: "form",
      title: "views.shortLinkEdit.title",
      path: "/content/links/short/[id]/edit",
      back: "shortLink",
      sections: [
        {
          id: "link",
          title: "views.shortLinkEdit.sections.link.title",
          fields: [
            {
              id: "key",
              label: "views.shortLinkEdit.sections.link.fields.key.label",
              kind: "readonly",
              help: "views.shortLinkEdit.sections.link.fields.key.help",
            },
            {
              id: "targetType",
              label: "views.shortLinkEdit.sections.link.fields.targetType.label",
              kind: "radio",
              options: [
                {
                  id: "an-entry-of-the-site",
                  label:
                    "views.shortLinkEdit.sections.link.fields.targetType.options.an-entry-of-the-site.label",
                  description:
                    "views.shortLinkEdit.sections.link.fields.targetType.options.an-entry-of-the-site.description",
                },
                {
                  id: "an-address",
                  label:
                    "views.shortLinkEdit.sections.link.fields.targetType.options.an-address.label",
                  description:
                    "views.shortLinkEdit.sections.link.fields.targetType.options.an-address.description",
                },
              ],
            },
            {
              id: "targetEntryId",
              label: "views.shortLinkEdit.sections.link.fields.targetEntryId.label",
              kind: "select",
            },
            {
              id: "targetUrl",
              label: "views.shortLinkEdit.sections.link.fields.targetUrl.label",
              kind: "text",
              ltr: true,
              help: "views.shortLinkEdit.sections.link.fields.targetUrl.help",
            },
            {
              id: "expiresAt",
              label: "views.shortLinkEdit.sections.link.fields.expiresAt.label",
              kind: "datetime",
              width: "half",
              help: "views.shortLinkEdit.sections.link.fields.expiresAt.help",
            },
            {
              id: "enabled",
              label: "views.shortLinkEdit.sections.link.fields.enabled.label",
              kind: "toggle",
              width: "half",
            },
            {
              id: "note",
              label: "views.shortLinkEdit.sections.link.fields.note.label",
              kind: "textarea",
            },
          ],
        },
      ],
      submit: {
        id: "submit",
        label: "views.shortLinkEdit.submit.label",
        operation: updateShortLink,
        toast: "views.shortLinkEdit.submit.toast",
      },
    },
  },
  dialogs: {
    deleteRedirect: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteRedirect.title",
      body: "dialogs.deleteRedirect.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteRedirect.confirm.label",
        operation: deleteRedirect,
      },
      toast: "dialogs.deleteRedirect.toast",
    },
    deleteAddressRule: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteAddressRule.title",
      body: "dialogs.deleteAddressRule.body",
      confirm: {
        id: "confirm",
        label: "dialogs.deleteAddressRule.confirm.label",
        operation: deleteRedirect,
      },
      toast: "dialogs.deleteAddressRule.toast",
    },
    nfRedirect: {
      kind: "form",
      icon: "external",
      title: "dialogs.nfRedirect.title",
      body: "dialogs.nfRedirect.body",
      callout: {
        tone: "info",
        body: "dialogs.nfRedirect.callout.body",
      },
      fields: [
        {
          id: "target",
          label: "dialogs.nfRedirect.fields.target.label",
          kind: "text",
          required: true,
          ltr: true,
        },
        {
          id: "statusCode",
          label: "dialogs.nfRedirect.fields.statusCode.label",
          kind: "radio",
          options: [
            {
              id: "301-permanent",
              label: "dialogs.nfRedirect.fields.statusCode.options.301-permanent.label",
            },
            {
              id: "302-temporary",
              label: "dialogs.nfRedirect.fields.statusCode.options.302-temporary.label",
            },
          ],
        },
        {
          id: "note",
          label: "dialogs.nfRedirect.fields.note.label",
          kind: "textarea",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.nfRedirect.confirm.label",
        operation: redirectNotFoundUrl,
      },
      toast: "dialogs.nfRedirect.toast",
    },
    nfRuleExists: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.nfRuleExists.title",
      body: "dialogs.nfRuleExists.body",
      confirm: {
        id: "confirm",
        label: "dialogs.nfRuleExists.confirm.label",
        operation: dismissNotFoundUrl,
      },
      toast: "dialogs.nfRuleExists.toast",
    },
    startCheck: {
      kind: "confirm",
      icon: "play",
      title: "dialogs.startCheck.title",
      body: "dialogs.startCheck.body",
      confirm: {
        id: "confirm",
        label: "dialogs.startCheck.confirm.label",
        operation: startLinkCheck,
      },
      toast: "dialogs.startCheck.toast",
    },
    qr: {
      kind: "form",
      icon: "grid",
      title: "dialogs.qr.title",
      callout: {
        tone: "warning",
        body: "dialogs.qr.callout.body",
      },
      fields: [
        {
          id: "size",
          label: "dialogs.qr.fields.size.label",
          kind: "number",
          width: "half",
          help: "dialogs.qr.fields.size.help",
        },
        {
          id: "margin",
          label: "dialogs.qr.fields.margin.label",
          kind: "number",
          width: "half",
          help: "dialogs.qr.fields.margin.help",
        },
        {
          id: "ecc",
          label: "dialogs.qr.fields.ecc.label",
          kind: "select",
          width: "half",
          options: [
            {
              id: "l",
              label: "dialogs.qr.fields.ecc.options.l.label",
            },
            {
              id: "m",
              label: "dialogs.qr.fields.ecc.options.m.label",
            },
            {
              id: "q",
              label: "dialogs.qr.fields.ecc.options.q.label",
            },
            {
              id: "h",
              label: "dialogs.qr.fields.ecc.options.h.label",
            },
          ],
        },
        {
          id: "includeInactive",
          label: "dialogs.qr.fields.includeInactive.label",
          kind: "toggle",
          width: "half",
          help: "dialogs.qr.fields.includeInactive.help",
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.qr.confirm.label",
        operation: getShortLinkQrCode,
      },
      toast: "dialogs.qr.toast",
    },
    deleteShort: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.deleteShort.title",
      body: "dialogs.deleteShort.body",
      callout: {
        tone: "info",
        body: "dialogs.deleteShort.callout.body",
      },
      typed: true,
      confirm: {
        id: "confirm",
        label: "dialogs.deleteShort.confirm.label",
        operation: deleteShortLink,
      },
      toast: "dialogs.deleteShort.toast",
    },
  },
};
