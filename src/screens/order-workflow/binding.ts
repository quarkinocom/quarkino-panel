import { getOrderWorkflow } from "@/lib/api/generated/quarkino-operations";
import type {
  ActionBinding,
  ConfirmDialogBinding,
  PageBinding,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";
import { perAnswer } from "@/lib/pages/per-answer";

import { EffectList, StateList } from "./StateList";
import { MoveForm, StateForm } from "./workflow-forms";
import {
  categoryChip,
  effectsOf,
  flagChips,
  movesIn,
  nameIn,
  statesIn,
  timerWords,
  whoChips,
  type Move,
  type State,
  type Workflow,
} from "./workflow";

type DrawnState = State & { in: number; out: number };
type DrawnMove = Move & { from: string; to: string };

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
    name: { value: ({ key, name }) => ({ title: name || key, subtitle: key }) },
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
    const known = statesIn(workflow);
    return movesIn(workflow).map((move) => ({
      ...move,
      from: nameIn(known, move.fromKey),
      to: nameIn(known, move.toKey),
    }));
  }),
  rowId: ({ key }) => key,
  rowName: ({ key, label }) => label || key,
  empty: "no-moves",
  columns: {
    label: { value: ({ key, label }) => ({ title: label || key, subtitle: key }) },
    path: { value: ({ from, to }, { words }) => words("path", { from, to }) },
    who: { value: whoChips },
    fx: { value: (move) => effectsOf(move).length },
    timer: { value: timerWords },
  },
};

const graph: RecordBinding<Workflow> = {
  kind: "record",
  source: { operation: getOrderWorkflow },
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
    "graph.the-order-s-path": { kind: "custom", Component: StateList },
    "states.states": states,
    "moves.moves": moves,
    "effects.effect-registry-from-the-code": { kind: "custom", Component: EffectList },
  },
};

/** The forms read the whole workflow, and the address says which part of it they are about. */
const edit: ActionBinding<State | Move> = { query: ({ key }) => ({ key }) };

const byKey = ({ key }: State | Move) => ({ params: { key } });

const retire: ConfirmDialogBinding<State> = {
  kind: "confirm",
  typed: ({ key }) => key,
  request: byKey,
};

export const binding: PageBinding = {
  views: {
    graph,
    state: { kind: "custom", Component: StateForm },
    transition: { kind: "custom", Component: MoveForm },
  },
  actions: { edit },
  dialogs: { retire, removeMove: { kind: "confirm", request: byKey } },
};
