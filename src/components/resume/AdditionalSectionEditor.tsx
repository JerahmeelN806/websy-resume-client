import { useId } from "react";
import { moveItem } from "../../lib/resumeSections";
import type { ResumeItem } from "../../types/resume";
import { OrderControls } from "./EditorOrdering";
import { useEditorOrdering } from "../../hooks/useEditorOrdering";
import RichTextField from "./RichTextField";

const fields = [
  ["title", "Title"],
  ["organization", "Organization or detail"],
  ["date", "Date or period"],
] as const;

export default function AdditionalSectionEditor({ items, onChange }: {
  items: ResumeItem[]; onChange: (next: ResumeItem[]) => void;
}) {
  const group = useId();
  const reorder = (from: number, to: number) => onChange(moveItem(items, from, to));
  const ordering = useEditorOrdering((from, to) => reorder(items.findIndex(item => item.id === from), items.findIndex(item => item.id === to)));
  const update = (id: string, patch: Partial<ResumeItem>) => onChange(items.map(item => item.id === id ? { ...item, ...patch } : item));
  return <div className="wre-entry-list">
    {items.map((item, index) => <div className="wre-entry" key={item.id} {...ordering.target(item.id)}>
      <OrderControls label={`entry ${index + 1}`} index={index} total={items.length}
        move={delta => reorder(index, index + delta)} drag={ordering.handle(item.id)} hidden={item.hidden}
        toggle={() => update(item.id, { hidden: !item.hidden })}
        remove={() => onChange(items.filter(other => other.id !== item.id))} />
      {fields.map(([field, name]) => {
        const inputId = `${group}-${index}-${field}`;
        return <label key={field} className="wre-field" htmlFor={inputId}>{name}
          <input id={inputId} value={item[field]} onChange={event => update(item.id, { [field]: event.target.value })} />
        </label>;
      })}
      <RichTextField label="Description" value={item.description} onChange={description => update(item.id, { description })} rows={3} />
    </div>)}
    <button type="button" className="wre-add" onClick={() => onChange([
      ...items, { id: crypto.randomUUID(), title: "", organization: "", date: "", description: "" },
    ])}>+ Add entry</button>
  </div>;
}
