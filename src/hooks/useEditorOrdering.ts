import { useRef } from "react";
import type { DragEvent } from "react";

export function useEditorOrdering(move: (from: string, to: string) => void) {
  const source = useRef<string | null>(null);
  return {
    handle(key: string) {
      return {
        draggable: true,
        onDragStart(event: DragEvent) {
          source.current = key;
          event.dataTransfer.setData("text/plain", key);
          event.dataTransfer.effectAllowed = "move";
        },
        onDragEnd() { source.current = null; },
      };
    },
    target(key: string) {
      return {
        onDragOver(event: DragEvent) { if (source.current && source.current !== key) event.preventDefault(); },
        onDrop(event: DragEvent) {
          if (!source.current || source.current === key) return;
          event.preventDefault();
          move(source.current, key);
          source.current = null;
        },
      };
    },
  };
}
