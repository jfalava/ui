import { Option, Schema } from "effect";

/**
 * Undo and redo for an editor, over snapshots of whatever it restores (a draft, which block was
 * open, which language was showing). Typing into one field is one step per word: `group` names
 * the field the last step is still collecting, and a typed space or newline ends it.
 */
export const History = <S extends Schema.Top>(snapshot: S) =>
  Schema.Struct({
    past: Schema.Array(snapshot),
    future: Schema.Array(snapshot),
    group: Schema.String,
  });

export type History<S> = Readonly<{
  past: ReadonlyArray<S>;
  future: ReadonlyArray<S>;
  group: string;
}>;

export const empty = { past: [], future: [], group: "" } as const;

const limit = 200;

/** Typing into a field: its key, and the value it now holds, or that value up to the caret. */
export const Typing = Schema.Struct({ key: Schema.String, value: Schema.String });
export type Typing = typeof Typing.Type;

/**
 * The history after one Message. `before` is the snapshot from before it, `isEdit` whether it
 * changed what snapshots hold, and `typing` the field it typed into, if any.
 */
export const record = <S>(
  history: History<S>,
  before: S,
  isEdit: boolean,
  typing: Typing | undefined,
): History<S> => {
  if (!isEdit) {
    return typing === undefined ? { ...history, group: "" } : history;
  }
  const continues = typing !== undefined && typing.key === history.group;
  return {
    past: continues ? history.past : [...history.past, before].slice(-limit),
    future: [],
    group: typing === undefined || /\s$/u.test(typing.value) ? "" : typing.key,
  };
};

/** Undo (`back`) or redo (`forward`): the snapshot to restore and the history after it. */
export const travel = <S>(
  history: History<S>,
  current: S,
  direction: "back" | "forward",
): Option.Option<Readonly<{ history: History<S>; target: S }>> => {
  const source = direction === "back" ? history.past : history.future;
  const target = source.at(-1);
  if (target === undefined) {
    return Option.none();
  }
  const rest = source.slice(0, -1);
  return Option.some({
    target,
    history:
      direction === "back"
        ? { past: rest, future: [...history.future, current], group: "" }
        : { past: [...history.past, current], future: rest, group: "" },
  });
};

/** Whether a Message changed what the snapshots hold. */
export const changed = <S>(before: S, after: S) => before !== after && isChanged(before, after);

/** Structural dirty check for plain draft data. */
export const isChanged = (draft: unknown, baseline: unknown) =>
  JSON.stringify(draft) !== JSON.stringify(baseline);
