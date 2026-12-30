import type { BlockBinding, FieldBindings, PageBinding } from "./binding.ts";
import {
  actionsOf,
  blocksOf,
  fieldsOf,
  type PageAction,
  type PageBlock,
  type PageConfig,
  type PageField,
} from "./schema.ts";

/**
 * Everything a config draws that its binding does not answer for, and the
 * reverse. A test runs it over every screen, so a config converted again after
 * the design changed says which columns nobody has connected yet instead of
 * drawing them empty.
 */
export function bindingProblems(config: PageConfig, binding: PageBinding): string[] {
  const problems: string[] = [];

  const same = (where: string, drawn: readonly string[], bound: object = {}) => {
    const known = Object.keys(bound);
    for (const id of drawn) if (!known.includes(id)) problems.push(`${where}.${id} is not bound`);
    for (const id of known) if (!drawn.includes(id)) problems.push(`${where}.${id} is not drawn`);
  };
  const ids = (entries: readonly { id: string }[] = []) => entries.map((entry) => entry.id);

  const fields = (where: string, drawn: readonly PageField[], bound: FieldBindings) => {
    same(where, ids(drawn), bound);
    for (const field of drawn) {
      const own = bound[field.id];
      if (!own) continue;
      const from = own.choices;
      if (from && !from.search && !from.operation.list && !from.pick)
        problems.push(
          `${where}.${field.id} reads ${from.operation.id}, which is no list: pick the rows`,
        );
      const choice = ["select", "multiselect", "radio", "checks"].includes(field.kind);
      if (choice && !own.choices && !own.options)
        same(`${where}.${field.id}`, ids(field.options), own.values);
      if (field.kind === "repeater" && !own.control)
        same(`${where}.${field.id}`, ids(field.columns), own.columns);
    }
  };

  const block = (where: string, drawn: PageBlock, bound?: BlockBinding) => {
    if (!bound) {
      // Words and links on their own have nothing to read.
      if (drawn.type !== "callout" && drawn.type !== "list") problems.push(`${where} is not bound`);
      return;
    }
    if (bound.kind === "custom") return;
    if (bound.kind !== drawn.type) {
      problems.push(`${where} is a ${drawn.type}, bound as a ${bound.kind}`);
      return;
    }
    if (drawn.type === "fields" && bound.kind === "fields")
      same(where, ids(drawn.rows), bound.rows);
    if (drawn.type === "stats" && bound.kind === "stats")
      same(where, ids(drawn.items), bound.items);
    if (drawn.type === "table" && bound.kind === "table")
      same(where, ids(drawn.columns), bound.columns);
    if (drawn.type === "form" && bound.kind === "form") fields(where, drawn.fields, bound.fields);
    if (drawn.type === "list" && bound.kind === "list") {
      const items = ids(drawn.items);
      for (const id of Object.keys(bound.items))
        if (!items.includes(id)) problems.push(`${where}.${id} is not drawn`);
    }
  };

  same("views", Object.keys(config.views), binding.views);
  same("dialogs", Object.keys(config.dialogs), binding.dialogs);

  for (const [id, view] of Object.entries(config.views)) {
    const bound = binding.views[id];
    if (!bound) continue;
    const where = `views.${id}`;
    if (view.kind === "custom" || bound.kind === "custom") {
      if (view.kind !== bound.kind) problems.push(`${where} is a ${view.kind}`);
    } else if (view.kind === "list") {
      if (bound.kind !== "list") problems.push(`${where} is a list`);
      else {
        same(`${where}.columns`, ids(view.columns), bound.columns);
        same(`${where}.filters`, ids(view.filters), bound.filters);
        same(`${where}.bulk`, ids(view.bulk), bound.bulk?.acts);
      }
    } else if (view.kind === "form") {
      if (bound.kind !== "form") problems.push(`${where} is a form`);
      else {
        fields(`${where}.fields`, fieldsOf(view), bound.fields);
        for (const one of blocksOf(view))
          block(`${where}.blocks.${one.id}`, one, bound.blocks?.[one.id]);
        // A change with one address reads its record first, or needs nothing read:
        // a new password starts from an empty form.
        const changes = view.submit.operation?.method === "PATCH" || view.path === view.editPath;
        if (!bound.request && !(changes && bound.edit))
          problems.push(`${where} has nothing to send`);
        if (view.editPath && !bound.edit)
          problems.push(`${where} has a page to edit on and no edit`);
        if (!view.editPath && !changes && bound.edit)
          problems.push(`${where} has an edit and no page for it`);
      }
    } else if (bound.kind !== "record") {
      problems.push(`${where} is a record`);
    } else {
      const drawn = [
        ...(view.callout ? [["callout", view.callout] as const] : []),
        ...view.tabs.flatMap((tab) =>
          [...tab.main, ...(tab.side ?? [])].map((one) => [`${tab.id}.${one.id}`, one] as const),
        ),
      ];
      for (const [key, one] of drawn) block(`${where}.blocks.${key}`, one, bound.blocks[key]);
      for (const key of Object.keys(bound.blocks))
        if (!drawn.some(([known]) => known === key))
          problems.push(`${where}.blocks.${key} is not drawn`);
    }
  }

  for (const [id, dialog] of Object.entries(config.dialogs)) {
    const bound = binding.dialogs?.[id];
    if (!bound || bound.kind === "custom") continue;
    if (dialog.design) problems.push(`dialogs.${id} holds ${dialog.design.join(", ")}: draw it`);
    else if (bound.kind !== dialog.kind) problems.push(`dialogs.${id} is a ${dialog.kind}`);
    else if (bound.kind === "form") fields(`dialogs.${id}`, dialog.fields ?? [], bound.fields);
    else if (dialog.typed && !bound.typed) problems.push(`dialogs.${id} has no word to type`);
  }

  const actions = Object.values(config.views).flatMap(actionsOf);
  // A block drawn by hand draws its own items, and what each of them offers.
  const byHand = new Set(
    Object.entries(config.views).flatMap(([id, view]) => {
      const bound = binding.views[id];
      if (!("tabs" in view) || bound?.kind !== "record") return [];
      return view.tabs.flatMap((tab) =>
        [...tab.main, ...(tab.side ?? [])].flatMap((one) =>
          one.type === "list" && bound.blocks[`${tab.id}.${one.id}`]?.kind === "custom"
            ? one.items.flatMap(({ action }) => action ?? [])
            : [],
        ),
      );
    }),
  );
  const calls = (action: PageAction) =>
    !action.to && action.operation !== undefined && action.operation.method !== "GET";
  const submits = new Set(
    Object.values(config.views).flatMap((view) => [
      ...(view.kind === "form" || view.kind === "custom" ? [view.submit] : []),
      ...blocksOf(view).flatMap((one) => (one.type === "form" ? [one.submit] : [])),
    ]),
  );
  for (const action of actions) {
    if (byHand.has(action)) continue;
    if (
      calls(action) &&
      !submits.has(action) &&
      !binding.actions?.[action.id]?.request &&
      !binding.actions?.[action.id]?.href
    )
      problems.push(`actions.${action.id} calls ${action.operation!.id} with nothing to send`);
    const own = binding.actions?.[action.id];
    if (!action.to && !action.operation && !own?.href && !own?.copies && !submits.has(action))
      problems.push(`actions.${action.id} does nothing when it is pressed`);
  }
  for (const id of Object.keys(binding.actions ?? {}))
    if (!actions.some((action) => action.id === id) && !binding.drawsItself?.includes(id))
      problems.push(`actions.${id} is not drawn`);

  return problems;
}
