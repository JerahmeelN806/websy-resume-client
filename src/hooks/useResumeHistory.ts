import { useCallback, useReducer } from "react";
import type { SetStateAction } from "react";
import { emptyData } from "../lib/normaliseResume";
import type { ResumeData } from "../types/resume";

const limit = 60;
type History = { past: ResumeData[]; data: ResumeData; future: ResumeData[] };
type Action =
  | { type: "load"; data: ResumeData }
  | { type: "update"; apply: SetStateAction<ResumeData> }
  | { type: "undo" | "redo" };

function reducer(history: History, action: Action): History {
  const { past, data, future } = history;
  if (action.type === "load") return { past: [], data: action.data, future: [] };
  if (action.type === "update") {
    const next = typeof action.apply === "function" ? action.apply(data) : action.apply;
    if (next === data) return history;
    return { past: [...past.slice(1 - limit), data], data: next, future: [] };
  }
  if (action.type === "undo" && past.length) return { past: past.slice(0, -1), data: past[past.length - 1], future: [data, ...future] };
  if (action.type === "redo" && future.length) return { past: [...past, data], data: future[0], future: future.slice(1) };
  return history;
}

export function useResumeHistory() {
  const [history, dispatch] = useReducer(reducer, undefined, () => ({ past: [], data: emptyData(), future: [] }));
  const loadData = useCallback((data: ResumeData) => dispatch({ type: "load", data }), []);
  return {
    data: history.data,
    setData: (apply: SetStateAction<ResumeData>) => dispatch({ type: "update", apply }),
    loadData,
    undo: () => dispatch({ type: "undo" }),
    redo: () => dispatch({ type: "redo" }),
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
  };
}
