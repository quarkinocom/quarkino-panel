/** Written by scripts/convert-screen.mjs. Change convert.json and run it again. */
import {
  deleteOrderWorkflowTransition,
  getOrderWorkflow,
  retireOrderWorkflowState,
  saveOrderWorkflowState,
  saveOrderWorkflowTransition,
} from "@/lib/api/generated/quarkino-operations";
import type { PageConfig } from "@/lib/pages/schema";

export const config: PageConfig = {
  id: "order-workflow",
  nav: "commerce.order_workflow",
  title: "title",
  operations: [
    deleteOrderWorkflowTransition,
    getOrderWorkflow,
    retireOrderWorkflowState,
    saveOrderWorkflowState,
    saveOrderWorkflowTransition,
  ],
  views: {
    graph: {
      kind: "blocks",
      title: "views.graph.title",
      subtitle: "views.graph.subtitle",
      path: "/commerce/order-workflow",
      actions: [
        {
          id: "reload",
          label: "views.graph.actions.reload.label",
          icon: "refresh",
          operation: getOrderWorkflow,
        },
        {
          id: "new-move",
          label: "views.graph.actions.new-move.label",
          icon: "chevFwd",
          operation: saveOrderWorkflowTransition,
          to: "view:transition",
        },
        {
          id: "new-state",
          label: "views.graph.actions.new-state.label",
          icon: "plus",
          primary: true,
          operation: saveOrderWorkflowState,
          to: "view:state",
        },
      ],
      tabs: [
        {
          id: "graph",
          label: "views.graph.tabs.graph.label",
          main: [
            {
              id: "stats",
              type: "stats",
              items: [
                {
                  id: "states",
                  label: "views.graph.tabs.graph.main.stats.items.states.label",
                  kind: "text",
                },
                {
                  id: "moves",
                  label: "views.graph.tabs.graph.main.stats.items.moves.label",
                  kind: "text",
                },
                {
                  id: "timed-moves",
                  label: "views.graph.tabs.graph.main.stats.items.timed-moves.label",
                  kind: "text",
                },
                {
                  id: "problems",
                  label: "views.graph.tabs.graph.main.stats.items.problems.label",
                  kind: "text",
                },
              ],
            },
            {
              id: "the-order-s-path",
              type: "custom",
              design: "flow",
              title: "views.graph.tabs.graph.main.the-order-s-path.title",
            },
            {
              id: "callout",
              type: "callout",
              title: "views.graph.tabs.graph.main.callout.title",
              tone: "info",
              body: "views.graph.tabs.graph.main.callout.body",
            },
          ],
        },
        {
          id: "states",
          label: "views.graph.tabs.states.label",
          main: [
            {
              id: "states",
              type: "table",
              title: "views.graph.tabs.states.main.states.title",
              actions: [
                {
                  id: "new-state",
                  label: "views.graph.tabs.states.main.states.actions.new-state.label",
                  icon: "plus",
                  operation: saveOrderWorkflowState,
                  to: "view:state",
                },
              ],
              columns: [
                {
                  id: "name",
                  label: "views.graph.tabs.states.main.states.columns.name.label",
                  kind: "title",
                },
                {
                  id: "cat",
                  label: "views.graph.tabs.states.main.states.columns.cat.label",
                  kind: "chip",
                },
                {
                  id: "flags",
                  label: "views.graph.tabs.states.main.states.columns.flags.label",
                  kind: "chips",
                },
                {
                  id: "vis",
                  label: "views.graph.tabs.states.main.states.columns.vis.label",
                  kind: "bool",
                },
                {
                  id: "n",
                  label: "views.graph.tabs.states.main.states.columns.n.label",
                  kind: "num",
                },
              ],
              rowActions: [
                {
                  id: "edit",
                  label: "views.graph.tabs.states.main.states.rowActions.edit.label",
                  icon: "edit",
                  operation: saveOrderWorkflowState,
                  to: "view:state",
                },
                {
                  id: "retire",
                  label: "views.graph.tabs.states.main.states.rowActions.retire.label",
                  icon: "trash",
                  tone: "danger",
                  operation: retireOrderWorkflowState,
                  to: "dialog:retire",
                },
              ],
              foot: "new-state",
            },
          ],
        },
        {
          id: "moves",
          label: "views.graph.tabs.moves.label",
          main: [
            {
              id: "moves",
              type: "table",
              title: "views.graph.tabs.moves.main.moves.title",
              actions: [
                {
                  id: "new-move",
                  label: "views.graph.tabs.moves.main.moves.actions.new-move.label",
                  icon: "plus",
                  operation: saveOrderWorkflowTransition,
                  to: "view:transition",
                },
              ],
              columns: [
                {
                  id: "label",
                  label: "views.graph.tabs.moves.main.moves.columns.label.label",
                  kind: "title",
                },
                {
                  id: "path",
                  label: "views.graph.tabs.moves.main.moves.columns.path.label",
                  kind: "text",
                },
                {
                  id: "who",
                  label: "views.graph.tabs.moves.main.moves.columns.who.label",
                  kind: "chip",
                },
                {
                  id: "fx",
                  label: "views.graph.tabs.moves.main.moves.columns.fx.label",
                  kind: "num",
                },
                {
                  id: "timer",
                  label: "views.graph.tabs.moves.main.moves.columns.timer.label",
                  kind: "text",
                },
              ],
              rowActions: [
                {
                  id: "edit",
                  label: "views.graph.tabs.moves.main.moves.rowActions.edit.label",
                  icon: "edit",
                  operation: saveOrderWorkflowTransition,
                  to: "view:transition",
                },
                {
                  id: "remove-move",
                  label: "views.graph.tabs.moves.main.moves.rowActions.remove-move.label",
                  icon: "trash",
                  tone: "danger",
                  operation: deleteOrderWorkflowTransition,
                  to: "dialog:removeMove",
                },
              ],
              foot: "new-move",
            },
          ],
        },
        {
          id: "effects",
          label: "views.graph.tabs.effects.label",
          main: [
            {
              id: "effect-registry-from-the-code",
              type: "list",
              title: "views.graph.tabs.effects.main.effect-registry-from-the-code.title",
              note: "views.graph.tabs.effects.main.effect-registry-from-the-code.note",
              items: [],
            },
          ],
        },
      ],
    },
    state: {
      kind: "custom",
      title: "views.state.title",
      subtitle: "views.state.subtitle",
      path: "/commerce/order-workflow/state",
      back: "graph",
      submit: {
        id: "submit",
        label: "views.state.submit.label",
        operation: saveOrderWorkflowState,
        toast: "views.state.submit.toast",
      },
    },
    transition: {
      kind: "custom",
      title: "views.transition.title",
      subtitle: "views.transition.subtitle",
      path: "/commerce/order-workflow/move",
      back: "graph",
      submit: {
        id: "submit",
        label: "views.transition.submit.label",
        operation: saveOrderWorkflowTransition,
        toast: "views.transition.submit.toast",
      },
    },
  },
  dialogs: {
    retire: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.retire.title",
      body: "dialogs.retire.body",
      callout: {
        tone: "warning",
        body: "dialogs.retire.callout.body",
      },
      typed: true,
      confirm: {
        id: "confirm",
        label: "dialogs.retire.confirm.label",
        operation: retireOrderWorkflowState,
      },
      toast: "dialogs.retire.toast",
    },
    retireRefused: {
      kind: "form",
      tone: "danger",
      title: "dialogs.retireRefused.title",
      design: ["callout"],
      confirm: {
        id: "confirm",
        label: "dialogs.retireRefused.confirm.label",
      },
    },
    draftMove: {
      kind: "form",
      tone: "danger",
      title: "dialogs.draftMove.title",
      design: ["list"],
      confirm: {
        id: "confirm",
        label: "dialogs.draftMove.confirm.label",
      },
    },
    changed: {
      kind: "confirm",
      icon: "refresh",
      title: "dialogs.changed.title",
      body: "dialogs.changed.body",
      confirm: {
        id: "confirm",
        label: "dialogs.changed.confirm.label",
        operation: getOrderWorkflow,
      },
      toast: "dialogs.changed.toast",
    },
    removeMove: {
      kind: "confirm",
      tone: "danger",
      title: "dialogs.removeMove.title",
      body: "dialogs.removeMove.body",
      confirm: {
        id: "confirm",
        label: "dialogs.removeMove.confirm.label",
        operation: deleteOrderWorkflowTransition,
      },
      toast: "dialogs.removeMove.toast",
    },
  },
};
