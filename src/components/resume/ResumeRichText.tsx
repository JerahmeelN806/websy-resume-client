import { Fragment } from "react";

// Formatting is intentionally restricted to text, emphasis and list items.
// Every captured string is rendered as a React text node.
function inline(text: string) {
  return text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g).map((part, index) => {
    if (index % 2 === 0) return part;
    return part.startsWith("**")
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : <em key={index}>{part.slice(1, -1)}</em>;
  });
}

export default function ResumeRichText({ text }: { text: string }) {
  const blocks: { kind: "text" | "list"; lines: string[] }[] = [];
  for (const line of text.split(/\r?\n/)) {
    const marker = line.match(/^\s*[-•]\s+(.*)$/);
    const kind = marker ? "list" : "text";
    const last = blocks.at(-1);
    const value = marker ? marker[1] : line;
    if (last?.kind === kind) last.lines.push(value);
    else blocks.push({ kind, lines: [value] });
  }
  return <div className="cv-description">{blocks.map(({ kind, lines }, index) =>
    kind === "list"
      ? <ul className="cv-bullets" key={index}>{lines.map((line, i) => <li key={i}>{inline(line)}</li>)}</ul>
      : <p key={index}>{lines.map((line, i) => <Fragment key={i}>{i > 0 && "\n"}{inline(line)}</Fragment>)}</p>)}</div>;
}
