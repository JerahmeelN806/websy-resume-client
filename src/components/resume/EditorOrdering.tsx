import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Trash2 } from "lucide-react";
import type { useEditorOrdering } from "../../hooks/useEditorOrdering";

export function OrderControls({ label, index, total, move, hidden, toggle, remove, drag }: {
  label: string;
  index: number;
  total: number;
  move: (delta: number) => void;
  hidden?: boolean;
  toggle?: () => void;
  remove?: () => void;
  drag?: ReturnType<ReturnType<typeof useEditorOrdering>["handle"]>;
}) {
  return <div className="wre-order">
    {drag && <span className="wre-grip" title="Drag to reorder" aria-hidden="true" {...drag}><GripVertical size={16} /></span>}
    <button className="wre-icon" type="button" disabled={index === 0} onClick={() => move(-1)} aria-label={`Move ${label} up`} title={`Move ${label} up`}><ArrowUp size={15} /></button>
    <button className="wre-icon" type="button" disabled={index === total - 1} onClick={() => move(1)} aria-label={`Move ${label} down`} title={`Move ${label} down`}><ArrowDown size={15} /></button>
    {toggle && <button className="wre-icon" type="button" onClick={toggle} aria-label={`${hidden ? "Show" : "Hide"} ${label}`} title={`${hidden ? "Show" : "Hide"} ${label}`}>
      {hidden ? <EyeOff size={16} /> : <Eye size={16} />}
    </button>}
    {remove && <button className="wre-icon wre-remove" type="button" onClick={remove} aria-label={`Remove ${label}`} title={`Remove ${label}`}><Trash2 size={15} /></button>}
  </div>;
}
