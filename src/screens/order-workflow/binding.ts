import { getOrderWorkflow } from "@/lib/api/generated/quarkino-operations";
import type {
  ActionBinding,
  ConfirmDialogBinding,
  PageBinding,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";
import { perAnswer } from "@/lib/pages/per-answer";

import { EffectList, PathGraph } from "./PathGraph";
import { MoveForm, StateForm } from "./workflow-forms";
import { ChangedDialog, DraftMoveDialog, RetireRefusedDialog } from "./refused-dialogs";
import {
  canGo,
  categoryChip,
  effectsOf,
  flagChips,
  movesIn,
  moveName,
  nameIn,
  stateName,
  statesIn,
  timerWords,
  whoChips,
  type Move,
  type State,
  type Workflow,
} from "./workflow";

type DrawnState = State & { in: number; out: number };
type DrawnMove = Move & { states: readonly State[] };

const states: TableBlockBinding<DrawnState> = {
  kind: "table",
  operation: getOrderWorkflow,
  pick: perAnswer((workflow: Workflow) => {
    const moves = movesIn(workflow);
    return statesIn(workflow).map((state) => ({
      ...state,
      in: moves.filter(({ toKey }) => toKey === state.key).length,
      out: moves.filter(({ fromKey }) => fromKey === state.key).length,
    }));
  }),
  rowId: ({ key }) => key,
  rowName: ({ key, name }) => name || key,
  empty: "no-states",
  columns: {
    name: {
      value: (state, reading) => ({ title: stateName(state, reading), subtitle: state.key }),
    },
    cat: { value: categoryChip },
    flags: { value: flagChips },
    vis: { value: ({ customerVisible }) => customerVisible ?? null },
    n: { value: ({ in: into, out }, { words }) => words("in-out", { in: into, out }) },
  },
};

const moves: TableBlockBinding<DrawnMove> = {
  kind: "table",
  operation: getOrderWorkflow,
  pick: perAnswer((workflow: Workflow) => {
    const states = statesIn(workflow);
    return movesIn(workflow).map((move) => ({ ...move, states }));
  }),
  rowId: ({ key }) => key,
  rowName: ({ key, label }) => label || key,
  empty: "no-moves",
  columns: {
    label: { value: (move, reading) => ({ title: moveName(move, reading), subtitle: move.key }) },
    path: {
      value: ({ states, fromKey, toKey }, reading) =>
        reading.words("path", {
          from: nameIn(states, fromKey, reading),
          to: nameIn(states, toKey, reading),
        }),
    },
    who: { value: whoChips },
    fx: { value: (move) => effectsOf(move).length },
    timer: { value: timerWords },
  },
};

const graph: RecordBinding<Workflow> = {
  kind: "record",
  source: { operation: getOrderWorkflow },
  subtitle: ({ version }, { words }) => words("subtitle-version", { version }),
  blocks: {
    "graph.stats": {
      kind: "stats",
      items: {
        states: { value: (workflow: Workflow) => statesIn(workflow).length },
        moves: { value: (workflow: Workflow) => movesIn(workflow).length },
        "timed-moves": {
          value: (workflow: Workflow) =>
            movesIn(workflow).filter(({ autoAfterMinutes }) => autoAfterMinutes).length,
        },
        problems: { value: ({ problems }: Workflow) => problems?.length ?? 0 },
      },
    },
    "graph.the-order-s-path": { kind: "custom", Component: PathGraph },
    "states.states": states,
    "moves.moves": moves,
    "effects.effect-registry-from-the-code": { kind: "custom", Component: EffectList },
  },
};

/** The forms read the whole workflow, and the address says which part of it they are about. */
const edit: ActionBinding<State | Move> = { query: ({ key }) => ({ key }) };

const byKey = ({ key }: State | Move) => ({ params: { key } });

/** A state or a move without which the order desk's drafts would be stuck. */
const keepsDrafts = { "order_workflow.draft_move_required": "draftMove" };

const retire: ConfirmDialogBinding<State> = {
  kind: "confirm",
  typed: ({ key }) => key,
  request: byKey,
  refusals: { "order_workflow.state_in_use": "retireRefused", ...keepsDrafts },
};

export const binding: PageBinding = {
  views: {
    graph,
    state: { kind: "custom", Component: StateForm },
    transition: { kind: "custom", Component: MoveForm },
  },
  actions: { edit, "remove-move": { when: canGo } },
  dialogs: {
    retire,
    retireRefused: { kind: "custom", Component: RetireRefusedDialog },
    removeMove: { kind: "confirm", request: byKey, refusals: keepsDrafts },
    draftMove: { kind: "custom", Component: DraftMoveDialog },
    changed: { kind: "custom", Component: ChangedDialog },
  },
};
