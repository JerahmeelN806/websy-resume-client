import { useDeferredValue, useMemo, useState } from "react";
import { CircleCheck, Info, ListChecks } from "lucide-react";
import WorkspaceDialog from "../WorkspaceDialog";
import { analyseResume } from "../../lib/atsCheck";
import type { ResumeData } from "../../types/resume";

export default function ResumeCheckDialog({ data, close, tailor }: { data: ResumeData; close: () => void; tailor: (job: string) => void }) {
  const [tab, setTab] = useState<"issues" | "job">("issues");
  const [job, setJob] = useState("");
  const query = useDeferredValue(job);
  const report = useMemo(() => analyseResume(data, query), [data, query]);
  return <WorkspaceDialog title="Resume check" onClose={close} className="wre-check">
    <section className="wre-check-score" aria-label="Heuristic score">
      <div><strong>{report.score}</strong> <span>out of 100</span></div>
      <progress max={100} value={report.score} aria-label="Resume score" />
      <p>{report.passed} of {report.total} applicable checks passed. Each check counts equally.</p>
      <p>This score checks common resume patterns and cannot predict how a particular employer will screen your resume.</p>
    </section>
    <div className="wre-segmented" role="group" aria-label="Check views">
      <button type="button" aria-pressed={tab === "issues"} onClick={() => setTab("issues")}>Issues ({report.issues.length})</button>
      <button type="button" aria-pressed={tab === "job"} onClick={() => setTab("job")}>Job match</button>
    </div>
    {tab === "issues" ? <>
      <ul className="wre-check-breakdown" aria-label="Score breakdown">
        {report.categories.map(category => <li key={category.category}><span>{category.category}</span><strong>{category.passed}/{category.total}</strong></li>)}
      </ul>
      {report.issues.length === 0 && <p className="wre-check-info"><CircleCheck size={17} /> All active checks passed.</p>}
      <ol className="wre-check-issues">
        {report.issues.map(issue => <li key={issue.label}>
          <ListChecks size={17} /><div><strong>{issue.label}</strong><p>{issue.section} · {issue.fix}</p></div>
        </li>)}
      </ol>
      {report.usesColumns && <p className="wre-check-info"><Info size={16} /> If an upload form scrambles the reading order, try a single-column layout or the editable Word export.</p>}
    </> : <>
      <label className="wre-field">Job description
        <textarea value={job} maxLength={20_000} rows={7} onChange={event => setJob(event.target.value)} placeholder="Paste a job description to compare terms" />
      </label>
      <p>Compares up to 30 frequent terms using exact word matches. Keyword coverage is separate from the score.</p>
      {query.trim() && <div className="wre-check-keywords">
        <section><h3>Matched ({report.match.matched.length})</h3><ul>{report.match.matched.map(term => <li key={term}>{term}</li>)}</ul></section>
        <section><h3>Missing ({report.match.missing.length})</h3><ul>{report.match.missing.map(term => <li key={term}>{term}</li>)}</ul></section>
      </div>}
      <button className="wd-control" type="button" onClick={() => tailor(job)}>Tailor a copy</button>
    </>}
  </WorkspaceDialog>;
}
