import { useId, useRef } from "react";
import { Bold, Italic, List } from "lucide-react";

export default function RichTextField({ label, value, onChange, rows = 4 }: {
  label: string; value: string; onChange: (text: string) => void; rows?: number;
}) {
  const id = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  function format(marker: string) {
    const field = input.current;
    if (!field) return;
    const { selectionStart, selectionEnd } = field;
    const line = value.lastIndexOf("\n", selectionStart - 1) + 1;
    const start = marker === "- " ? line : selectionStart;
    const selected = value.slice(start, selectionEnd);
    const endMarker = marker === "- " ? "" : marker;
    const replacement = marker === "- " ? selected.split("\n").map(part => marker + part).join("\n") : marker + selected + endMarker;
    onChange(value.slice(0, start) + replacement + value.slice(selectionEnd));
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(start + marker.length, start + replacement.length - endMarker.length);
    });
  }
  return <div className="wre-richtext">
    <label htmlFor={id}>{label}</label>
    <div role="group" aria-label={`${label} formatting`} className="wre-format">
      <button className="wre-icon" type="button" title="Bold" aria-label="Bold" onMouseDown={event => event.preventDefault()} onClick={() => format("**")}><Bold size={15} /></button>
      <button className="wre-icon" type="button" title="Italic" aria-label="Italic" onMouseDown={event => event.preventDefault()} onClick={() => format("*")}><Italic size={15} /></button>
      <button className="wre-icon" type="button" title="Bulleted list" aria-label="Bulleted list" onMouseDown={event => event.preventDefault()} onClick={() => format("- ")}><List size={16} /></button>
    </div>
    <textarea ref={input} id={id} rows={rows} value={value} onChange={event => onChange(event.target.value)} />
  </div>;
}
