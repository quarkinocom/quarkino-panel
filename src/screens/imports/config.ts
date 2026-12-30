/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  applyImportJob,
  cancelImportJob,
  downloadImportFailures,
  downloadImportTemplate,
  getExportJob,
  listImportJobRecords,
  listImporters,
  previewImportJob,
  uploadImport,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "imports",
  nav: "data.imports",
  title: "title",
  operations: [
    applyImportJob,
    cancelImportJob,
    downloadImportFailures,
    downloadImportTemplate,
    getExportJob,
    listImportJobRecords,
    listImporters,
    previewImportJob,
    uploadImport,
  ],
  views: {
    list: {
      kind: "list",
      title: "title",
      subtitle: "views.list.subtitle",
      path: "/data/imports",
      actions: [
        {
          id: "upload-a-file-2",
          label: "views.list.actions.upload-a-file-2.label",
          icon: "upload",
          primary: true,
          operation: uploadImport,
          to: "dialog:pick",
        },
      ],
      columns: [
        {
          id: "name",
          label: "views.list.columns.name.label",
          kind: "title",
        },
        {
          id: "key",
          label: "views.list.columns.key.label",
          kind: "code",
        },
        {
          id: "match",
          label: "views.list.columns.match.label",
          kind: "text",
        },
        {
          id: "cols",
          label: "views.list.columns.cols.label",
          kind: "num",
        },
      ],
      card: {
        title: "name",
        sub: "key",
        meta: ["match"],
        end: "cols",
      },
      rowActions: [
        {
          id: "download-template",
          label: "views.list.rowActions.download-template.label",
          icon: "download",
          operation: downloadImportTemplate,
          to: "dialog:template",
        },
        {
          id: "upload-a-file",
          label: "views.list.rowActions.upload-a-file.label",
          icon: "upload",
          operation: uploadImport,
          to: "view:upload",
        },
      ],
      open: "view:upload",
      empty: {
        title: "views.list.empty.title",
        body: "views.list.empty.body",
        icon: "upload",
      },
    },
    upload: {
      kind: "custom",
      title: "views.upload.title",
      subtitle: "views.upload.subtitle",
      path: "/data/imports/[key]",
      back: "list",
    },
    preview: {
      kind: "custom",
      title: "views.preview.title",
      subtitle: "views.preview.subtitle",
      path: "/data/imports/[key]/jobs/[id]",
      back: "upload",
    },
  },
  dialogs: {
    template: {
      kind: "form",
      icon: "download",
      title: "dialogs.template.title",
      body: "dialogs.template.body",
      callout: {
        tone: "info",
        body: "dialogs.template.callout.body",
      },
      fields: [
        {
          id: "format",
          label: "dialogs.template.fields.format.label",
          kind: "radio",
          options: [
            {
              id: "csv",
              label: "dialogs.template.fields.format.options.csv.label",
            },
            {
              id: "xlsx",
              label: "dialogs.template.fields.format.options.xlsx.label",
            },
            {
              id: "jsonl",
              label: "dialogs.template.fields.format.options.jsonl.label",
            },
          ],
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.template.confirm.label",
        operation: downloadImportTemplate,
      },
      toast: "dialogs.template.toast",
    },
    apply: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.apply.title",
      callout: {
        tone: "warning",
        body: "dialogs.apply.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.apply.confirm.label",
        operation: applyImportJob,
      },
      toast: "dialogs.apply.toast",
    },
    applyPlaces: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.applyPlaces.title",
      body: "dialogs.applyPlaces.body",
      callout: {
        tone: "info",
        body: "dialogs.applyPlaces.callout.body",
      },
      confirm: {
        id: "confirm",
        label: "dialogs.applyPlaces.confirm.label",
        operation: applyImportJob,
      },
      toast: "dialogs.applyPlaces.toast",
    },
    stopPreview: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.stopPreview.title",
      body: "dialogs.stopPreview.body",
      confirm: {
        id: "confirm",
        label: "dialogs.stopPreview.confirm.label",
        operation: cancelImportJob,
      },
      toast: "dialogs.stopPreview.toast",
    },
    stopBest: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.stopBest.title",
      body: "dialogs.stopBest.body",
      confirm: {
        id: "confirm",
        label: "dialogs.stopBest.confirm.label",
        operation: cancelImportJob,
      },
      toast: "dialogs.stopBest.toast",
    },
    stopAll: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.stopAll.title",
      body: "dialogs.stopAll.body",
      confirm: {
        id: "confirm",
        label: "dialogs.stopAll.confirm.label",
        operation: cancelImportJob,
      },
      toast: "dialogs.stopAll.toast",
    },
    notPreviewable: {
      kind: "confirm",
      icon: "alert",
      title: "dialogs.notPreviewable.title",
      body: "dialogs.notPreviewable.body",
      confirm: {
        id: "confirm",
        label: "dialogs.notPreviewable.confirm.label",
        operation: uploadImport,
        to: "view:upload",
      },
    },
    pick: {
      kind: "form",
      icon: "upload",
      title: "dialogs.pick.title",
      body: "dialogs.pick.body",
      fields: [
        {
          id: "key",
          label: "dialogs.pick.fields.key.label",
          kind: "select",
          required: true,
        },
      ],
      confirm: {
        id: "confirm",
        label: "dialogs.pick.confirm.label",
        operation: uploadImport,
      },
    },
  },
};
