import { useCallback, useReducer } from 'react';

/** Changes with the same tag within this time are undone together. */
const GROUP_TIME = 1_000;
const LIMIT = 100;

type History<Value> = {
    past: Value[];
    present: Value;
    future: Value[];
    tag: string | null;
    at: number;
};

type Action<Value> =
    | {
          type: 'change';
          update: (value: Value) => Value;
          tag: string | null;
          at: number;
      }
    | { type: 'undo' }
    | { type: 'redo' };

function reduce<Value>(
    history: History<Value>,
    action: Action<Value>,
): History<Value> {
    const { past, present, future } = history;

    if (action.type === 'undo') {
        return past.length === 0
            ? history
            : {
                  past: past.slice(0, -1),
                  present: past[past.length - 1],
                  future: [present, ...future],
                  tag: null,
                  at: 0,
              };
    }

    if (action.type === 'redo') {
        return future.length === 0
            ? history
            : {
                  past: [...past, present],
                  present: future[0],
                  future: future.slice(1),
                  tag: null,
                  at: 0,
              };
    }

    const next = action.update(present);

    if (next === present) {
        return history;
    }

    const continues =
        action.tag !== null &&
        action.tag === history.tag &&
        action.at - history.at < GROUP_TIME;

    return {
        past: continues ? past : [...past, present].slice(-LIMIT),
        present: next,
        future: [],
        tag: action.tag,
        at: action.at,
    };
}

/** State that can be undone and redone. */
export function useHistory<Value>(initial: () => Value) {
    const [history, dispatch] = useReducer(
        reduce<Value>,
        null,
        (): History<Value> => ({
            past: [],
            present: initial(),
            future: [],
            tag: null,
            at: 0,
        }),
    );

    const change = useCallback(
        (update: (value: Value) => Value, tag: string | null = null) =>
            dispatch({ type: 'change', update, tag, at: Date.now() }),
        [],
    );
    const undo = useCallback(() => dispatch({ type: 'undo' }), []);
    const redo = useCallback(() => dispatch({ type: 'redo' }), []);

    return {
        value: history.present,
        change,
        undo,
        redo,
        canUndo: history.past.length > 0,
        canRedo: history.future.length > 0,
    };
}
