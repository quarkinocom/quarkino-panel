/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  confirmMediaUpload,
  deleteMedia,
  getMedia,
  listMedia,
  listMediaFolders,
  listMediaUsages,
  listOrphanMedia,
  mintMediaPrivateLink,
  mintMediaUploadGrant,
  rescanMedia,
  setMediaFocalPoint,
  setMediaPoster,
  updateMediaMetadata,
  uploadEditorMedia,
  uploadMedia,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "media",
  nav: "content.media",
  title: "title",
  operations: [
    confirmMediaUpload,
    deleteMedia,
    getMedia,
    listMedia,
    listMediaFolders,
    listMediaUsages,
    listOrphanMedia,
    mintMediaPrivateLink,
    mintMediaUploadGrant,
    rescanMedia,
    setMediaFocalPoint,
    setMediaPoster,
    updateMediaMetadata,
    uploadEditorMedia,
    uploadMedia,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      path: "/content/media",
      actions: [
        {
          id: "folders",
          label: "views.list.actions.folders.label",
          icon: "folder",
          operation: listMediaFolders,
          to: "dialog:folders",
        },
        {
          id: "not-used",
          label: "views.list.actions.not-used.label",
          icon: "archive",
          operation: listOrphanMedia,
          to: "view:orphans",
        },
        {
          id: "upload",
          label: "views.list.actions.upload.label",
          icon: "upload",
          primary: true,
          operation: uploadMedia,
          to: "dialog:upload",
        },
      ],
      search: "views.list.search",
      filters: [
        {
          id: "kind",
          label: "views.list.filters.kind.label",
        },
        {
          id: "folder",
          label: "views.list.filters.folder.label",
        },
        {
          id: "format-family",
          label: "views.list.filters.format-family.label",
        },
        {
          id: "label",
          label: "views.list.filters.label.label",
        },
        {
          id: "uploaded",
          label: "views.list.filters.uploaded.label",
        },
      ],
      columns: [
        {
          id: "file",
          label: "views.list.columns.file.label",
          kind: "thumb",
        },
        {
          id: "kind",
          label: "views.list.columns.kind.label",
          kind: "chip",
        },
        {
          id: "scan",
          label: "views.list.columns.scan.label",
          kind: "chip",
        },
        {
          id: "folder",
          label: "views.list.columns.folder.label",
          kind: "text",
        },
        {
          id: "alt",
          label: "views.list.columns.alt.label",
          kind: "chip",
        },
        {
          id: "dims",
          label: "views.list.columns.dims.label",
          kind: "code",
        },
        {
          id: "size",
          label: "views.list.columns.size.label",
          kind: "num",
        },
        {
          id: "created",
          label: "views.list.columns.created.label",
          kind: "date",
        },
      ],
      card: {
        title: "file",
        sub: "folder",
        chips: ["kind"],
        meta: ["scan", "size", "created"],
      },
      rowActions: [
        {
          id: "open",
          label: "views.list.rowActions.open.label",
          icon: "eye",
          operation: getMedia,
          to: "view:detail",
        },
        {
          id: "check-again",
          label: "views.list.rowActions.check-again.label",
          icon: "shieldCheck",
          operation: rescanMedia,
          to: "dialog:rescan",
        },
        {
          id: "check-again-2",
          label: "views.list.rowActions.check-again-2.label",
          icon: "shieldCheck",
          operation: rescanMedia,
          to: "dialog:rescanServed",
        },
        {
          id: "private-link",
          label: "views.list.rowActions.private-link.label",
          icon: "lock",
          operation: mintMediaPrivateLink,
          to: "dialog:privateLink",
        },
        {
          id: "describe-and-file",
          label: "views.list.rowActions.describe-and-file.label",
          icon: "edit",
          operation: updateMediaMetadata,
          to: "view:describe",
        },
        {
          id: "where-is-it-used",
          label: "views.list.rowActions.where-is-it-used.label",
          icon: "link",
          operation: listMediaUsages,
          to: "view:detail",
        },
        {
          id: "copy-address",
          label: "views.list.rowActions.copy-address.label",
          icon: "copy",
          toast: "views.list.rowActions.copy-address.toast",
        },
        {
          id: "delete",
          label: "views.list.rowActions.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteMedia,
          to: "dialog:delete",
        },
      ],
      bulk: [
        {
          id: "delete-selected",
          label: "views.list.bulk.delete-selected.label",
          icon: "trash",
          tone: "danger",
        },
      ],
      open: "view:detail",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "image",
        action: {
          id: "upload",
          label: "views.list.empty.action.label",
          icon: "upload",
          to: "dialog:upload",
        },
      },
    },
    detail: {
      kind: "detail",
      title: "title",
      path: "/content/media/[id]",
      back: "list",
      actions: [
        {
          id: "open-by-a-private-link",
          label: "views.detail.actions.open-by-a-private-link.label",
          icon: "lock",
          operation: mintMediaPrivateLink,
          to: "dialog:privateLink",
        },
        {
          id: "check-again",
          label: "views.detail.actions.check-again.label",
          icon: "shieldCheck",
          operation: rescanMedia,
          to: "dialog:rescan",
        },
        {
          id: "check-again-2",
          label: "views.detail.actions.check-again-2.label",
          icon: "shieldCheck",
          operation: rescanMedia,
          to: "dialog:rescanServed",
        },
        {
          id: "focal-point",
          label: "views.detail.actions.focal-point.label",
          icon: "pin",
          operation: setMediaFocalPoint,
          to: "dialog:focal",
        },
        {
          id: "describe-and-file",
          label: "views.detail.actions.describe-and-file.label",
          icon: "edit",
          primary: true,
          operation: updateMediaMetadata,
          to: "view:describe",
        },
      ],
      more: [
        {
          id: "delete",
          label: "views.detail.more.delete.label",
          icon: "trash",
          tone: "danger",
          operation: deleteMedia,
          to: "dialog:delete",
        },
      ],
      tabs: [
        {
          id: "overview",
          label: "views.detail.tabs.overview.label",
          main: [
            {
              id: "the-virus-scanner-refused-this-file",
              type: "callout",
              title: "views.detail.tabs.overview.main.the-virus-scanner-refused-this-file.title",
              tone: "danger",
              body: "views.detail.tabs.overview.main.the-virus-scanner-refused-this-file.body",
            },
            {
              id: "this-file-could-not-be-checked",
              type: "callout",
              title: "views.detail.tabs.overview.main.this-file-could-not-be-checked.title",
              tone: "warning",
              body: "views.detail.tabs.overview.main.this-file-could-not-be-checked.body",
            },
            {
              id: "this-file-is-being-checked",
              type: "callout",
              title: "views.detail.tabs.overview.main.this-file-is-being-checked.title",
              tone: "info",
              body: "views.detail.tabs.overview.main.this-file-is-being-checked.body",
            },
            {
              id: "preview",
              type: "custom",
              design: "media",
              title: "views.detail.tabs.overview.main.preview.title",
              note: "views.detail.tabs.overview.main.preview.note",
            },
            {
              id: "file",
              type: "fields",
              title: "views.detail.tabs.overview.main.file.title",
              rows: [
                {
                  id: "address",
                  label: "views.detail.tabs.overview.main.file.rows.address.label",
                  kind: "code",
                },
                {
                  id: "original-name",
                  label: "views.detail.tabs.overview.main.file.rows.original-name.label",
                  kind: "code",
                },
                {
                  id: "mime-type",
                  label: "views.detail.tabs.overview.main.file.rows.mime-type.label",
                  kind: "code",
                },
                {
                  id: "dimensions",
                  label: "views.detail.tabs.overview.main.file.rows.dimensions.label",
                  kind: "code",
                },
                {
                  id: "size",
                  label: "views.detail.tabs.overview.main.file.rows.size.label",
                  kind: "text",
                },
                {
                  id: "folder",
                  label: "views.detail.tabs.overview.main.file.rows.folder.label",
                  kind: "text",
                },
                {
                  id: "virus-scan",
                  label: "views.detail.tabs.overview.main.file.rows.virus-scan.label",
                  kind: "chip",
                },
                {
                  id: "checked-at",
                  label: "views.detail.tabs.overview.main.file.rows.checked-at.label",
                  kind: "date",
                },
                {
                  id: "what-the-scanner-said",
                  label: "views.detail.tabs.overview.main.file.rows.what-the-scanner-said.label",
                  kind: "code",
                },
                {
                  id: "focal-point",
                  label: "views.detail.tabs.overview.main.file.rows.focal-point.label",
                  kind: "code",
                },
                {
                  id: "uploaded",
                  label: "views.detail.tabs.overview.main.file.rows.uploaded.label",
                  kind: "text",
                },
              ],
            },
          ],
          side: [
            {
              id: "texts-per-language",
              type: "list",
              title: "views.detail.tabs.overview.side.texts-per-language.title",
              actions: [
                {
                  id: "edit",
                  label: "views.detail.tabs.overview.side.texts-per-language.actions.edit.label",
                  icon: "edit",
                  operation: updateMediaMetadata,
                  to: "view:describe",
                },
              ],
              items: [],
            },
            {
              id: "some-files-open-from-their-own-record",
              type: "callout",
              title: "views.detail.tabs.overview.side.some-files-open-from-their-own-record.title",
              tone: "info",
              body: "views.detail.tabs.overview.side.some-files-open-from-their-own-record.body",
            },
            {
              id: "a-new-crop-shows-at-once",
              type: "callout",
              title: "views.detail.tabs.overview.side.a-new-crop-shows-at-once.title",
              tone: "info",
              body: "views.detail.tabs.overview.side.a-new-crop-shows-at-once.body",
            },
          ],
        },
        {
          id: "sizes",
          label: "views.detail.tabs.sizes.label",
          main: [
            {
              id: "sizes-cut-by-the-upload-policy",
              type: "table",
              title: "views.detail.tabs.sizes.main.sizes-cut-by-the-upload-policy.title",
              note: "views.detail.tabs.sizes.main.sizes-cut-by-the-upload-policy.note",
              columns: [
                {
                  id: "v",
                  label:
                    "views.detail.tabs.sizes.main.sizes-cut-by-the-upload-policy.columns.v.label",
                  kind: "code",
                },
                {
                  id: "d",
                  label:
                    "views.detail.tabs.sizes.main.sizes-cut-by-the-upload-policy.columns.d.label",
                  kind: "code",
                },
                {
                  id: "u",
                  label:
                    "views.detail.tabs.sizes.main.sizes-cut-by-the-upload-policy.columns.u.label",
                  kind: "code",
                },
              ],
              rowActions: [
                {
                  id: "copy-address",
                  label:
                    "views.detail.tabs.sizes.main.sizes-cut-by-the-upload-policy.rowActions.copy-address.label",
                  icon: "copy",
                  toast:
                    "views.detail.tabs.sizes.main.sizes-cut-by-the-upload-policy.rowActions.copy-address.toast",
                },
              ],
            },
          ],
        },
        {
          id: "usages",
          label: "views.detail.tabs.usages.label",
          main: [
            {
              id: "records-this-file-is-attached-to",
              type: "table",
              title: "views.detail.tabs.usages.main.records-this-file-is-attached-to.title",
              note: "views.detail.tabs.usages.main.records-this-file-is-attached-to.note",
              actions: [
                {
                  id: "refresh",
                  label:
                    "views.detail.tabs.usages.main.records-this-file-is-attached-to.actions.refresh.label",
                  icon: "refresh",
                  operation: listMediaUsages,
                },
              ],
              columns: [
                {
                  id: "t",
                  label:
                    "views.detail.tabs.usages.main.records-this-file-is-attached-to.columns.t.label",
                  kind: "chip",
                },
                {
                  id: "id",
                  label:
                    "views.detail.tabs.usages.main.records-this-file-is-attached-to.columns.id.label",
                  kind: "code",
                },
                {
                  id: "g",
                  label:
                    "views.detail.tabs.usages.main.records-this-file-is-attached-to.columns.g.label",
                  kind: "text",
                },
                {
                  id: "o",
                  label:
                    "views.detail.tabs.usages.main.records-this-file-is-attached-to.columns.o.label",
                  kind: "num",
                },
              ],
              rowActions: [
                {
                  id: "open-the-record",
                  label:
                    "views.detail.tabs.usages.main.records-this-file-is-attached-to.rowActions.open-the-record.label",
                  icon: "external",
                },
              ],
            },
          ],
        },
      ],
    },
    describe: {
      kind: "form",
      title: "views.describe.title",
      subtitle: "views.describe.subtitle",
      path: "/content/media/[id]/edit",
      back: "detail",
      sections: [
        {
          id: "for-someone-who-cannot-see-it",
          title: "views.describe.sections.for-someone-who-cannot-see-it.title",
          description: "views.describe.sections.for-someone-who-cannot-see-it.description",
          fields: [
            {
              id: "altText",
              label: "views.describe.sections.for-someone-who-cannot-see-it.fields.altText.label",
              kind: "translations",
              help: "views.describe.sections.for-someone-who-cannot-see-it.fields.altText.help",
            },
            {
              id: "title",
              label: "views.describe.sections.for-someone-who-cannot-see-it.fields.title.label",
              kind: "translations",
              help: "views.describe.sections.for-someone-who-cannot-see-it.fields.title.help",
            },
            {
              id: "caption",
              label: "views.describe.sections.for-someone-who-cannot-see-it.fields.caption.label",
              kind: "translations",
              help: "views.describe.sections.for-someone-who-cannot-see-it.fields.caption.help",
            },
          ],
        },
        {
          id: "folder",
          title: "views.describe.sections.folder.title",
          description: "views.describe.sections.folder.description",
          fields: [
            {
              id: "folder",
              label: "views.describe.sections.folder.fields.folder.label",
              kind: "text",
              help: "views.describe.sections.folder.fields.folder.help",
            },
          ],
        },
      ],
      side: [
        {
          id: "media",
          type: "custom",
          design: "media",
        },
        {
          id: "the-last-save-wins",
          type: "callout",
          title: "views.describe.side.the-last-save-wins.title",
          tone: "warning",
          body: "views.describe.side.the-last-save-wins.body",
        },
      ],
      submit: {
        id: "submit",
        label: "views.describe.submit.label",
        operation: updateMediaMetadata,
        toast: "views.describe.submit.toast",
      },
    },
    orphans: {
      kind: "blocks",
      title: "views.orphans.title",
      subtitle: "views.orphans.subtitle",
      path: "/content/media/unused",
      back: "list",
      actions: [
        {
          id: "refresh",
          label: "views.orphans.actions.refresh.label",
          icon: "refresh",
          operation: listOrphanMedia,
        },
      ],
      tabs: [
        {
          id: "all",
          label: "views.orphans.tabs.all.label",
          main: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "files",
                  label: "views.orphans.tabs.all.main.stats.items.files.label",
                  kind: "text",
                },
                {
                  id: "total-size",
                  label: "views.orphans.tabs.all.main.stats.items.total-size.label",
                  kind: "text",
                },
                {
                  id: "image-video-file",
                  label: "views.orphans.tabs.all.main.stats.items.image-video-file.label",
                  kind: "text",
                },
                {
                  id: "grace",
                  label: "views.orphans.tabs.all.main.stats.items.grace.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "the-text-search-was-not-complete",
              type: "callout",
              title: "views.orphans.tabs.all.main.the-text-search-was-not-complete.title",
              tone: "warning",
              body: "views.orphans.tabs.all.main.the-text-search-was-not-complete.body",
            },
            {
              id: "files",
              type: "table",
              title: "views.orphans.tabs.all.main.files.title",
              columns: [
                {
                  id: "f",
                  label: "views.orphans.tabs.all.main.files.columns.f.label",
                  kind: "thumb",
                },
                {
                  id: "k",
                  label: "views.orphans.tabs.all.main.files.columns.k.label",
                  kind: "chip",
                },
                {
                  id: "s",
                  label: "views.orphans.tabs.all.main.files.columns.s.label",
                  kind: "num",
                },
                {
                  id: "a",
                  label: "views.orphans.tabs.all.main.files.columns.a.label",
                  kind: "num",
                },
              ],
              rowActions: [
                {
                  id: "open",
                  label: "views.orphans.tabs.all.main.files.rowActions.open.label",
                  icon: "eye",
                  operation: getMedia,
                  to: "view:detail",
                },
                {
                  id: "delete",
                  label: "views.orphans.tabs.all.main.files.rowActions.delete.label",
                  icon: "trash",
                  tone: "danger",
                  operation: deleteMedia,
                  to: "dialog:delete",
                },
              ],
            },
          ],
        },
      ],
    },
  },
  dialogs: {
    upload: {
      kind: "form",
      icon: "upload",
      title: "dialogs.upload.title",
      callout: {
        tone: "info",
        body: "dialogs.upload.callout.body",
      },
      design: ["bars"],
      confirm: {
        id: "confirm",
        label: "dialogs.upload.confirm.label",
        operation: uploadMedia,
      },
      toast: "dialogs.upload.toast",
    },
    privateLink: {
      kind: "form",
      icon: "lock",
      title: "dialogs.privateLink.title",
      body: "dialogs.privateLink.body",
      callout: {
        tone: "warning",
        body: "dialogs.privateLink.callout.body",
      },
      fields: [
        {
          id: "variant",
          label: "dialogs.privateLink.fields.variant.label",
          kind: "select",
          help: "dialogs.privateLink.fields.variant.help",
          options: [
            {
              id: "original",
              label: "dialogs.privateLink.fields.variant.options.original.label",
            },
          ],
        },
      ],
      design: ["code", "fields"],
      confirm: {
        id: "confirm",
        label: "dialogs.privateLink.confirm.label",
        operation: mintMediaPrivateLink,
      },
      toast: "dialogs.privateLink.toast",
    },
    rescan: {
      kind: "confirm",
      icon: "shieldCheck",
      title: "dialogs.rescan.title",
      body: "dialogs.rescan.body",
      confirm: {
        id: "confirm",
        label: "dialogs.rescan.confirm.label",
        operation: rescanMedia,
      },
      toast: "dialogs.rescan.toast",
    },
    rescanServed: {
      kind: "confirm",
      icon: "shieldCheck",
      title: "dialogs.rescanServed.title",
      body: "dialogs.rescanServed.body",
      callout: {
        tone: "warning",
        body: "dialogs.rescanServed.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.rescanServed.confirm.label",
        operation: rescanMedia,
      },
      toast: "dialogs.rescanServed.toast",
    },
    folders: {
      kind: "form",
      icon: "folder",
      title: "dialogs.folders.title",
      design: ["list", "callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.folders.confirm.label",
      },
    },
    focal: {
      kind: "form",
      icon: "pin",
      title: "dialogs.focal.title",
      body: "dialogs.focal.body",
      callout: {
        tone: "warning",
        body: "dialogs.focal.callout.body",
      },
      fields: [
        {
          id: "x",
          label: "dialogs.focal.fields.x.label",
          kind: "number",
          width: "half",
          help: "dialogs.focal.fields.x.help",
        },
        {
          id: "y",
          label: "dialogs.focal.fields.y.label",
          kind: "number",
          width: "half",
          help: "dialogs.focal.fields.y.help",
        },
      ],
      design: ["media"],
      confirm: {
        id: "confirm",
        label: "dialogs.focal.confirm.label",
        operation: setMediaFocalPoint,
      },
      toast: "dialogs.focal.toast",
    },
    poster: {
      kind: "form",
      icon: "image",
      title: "dialogs.poster.title",
      body: "dialogs.poster.body",
      fields: [
        {
          id: "posterAssetId",
          label: "dialogs.poster.fields.posterAssetId.label",
          kind: "readonly",
        },
      ],
      design: ["media"],
      confirm: {
        id: "confirm",
        label: "dialogs.poster.confirm.label",
        operation: setMediaPoster,
      },
      toast: "dialogs.poster.toast",
    },
    delete: {
      kind: "form",
      tone: "danger",
      title: "dialogs.delete.title",
      body: "dialogs.delete.body",
      callout: {
        tone: "danger",
        body: "dialogs.delete.callout.body",
      },
      fields: [
        {
          id: "force",
          label: "dialogs.delete.fields.force.label",
          kind: "toggle",
          help: "dialogs.delete.fields.force.help",
        },
      ],
      typed: true,
      confirm: {
        id: "confirm",
        label: "dialogs.delete.confirm.label",
        operation: deleteMedia,
      },
      toast: "dialogs.delete.toast",
    },
  },
};
