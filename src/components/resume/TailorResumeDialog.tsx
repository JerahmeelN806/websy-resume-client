import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import WorkspaceDialog from "../WorkspaceDialog";
import { analyseResume, resumeWords } from "../../lib/atsCheck";
import { apiRequest } from "../../lib/api";
import type { Resume, ResumeData } from "../../types/resume";

export default function TailorResumeDialog({ title, data, description, close, saveSource }: {
  title: string; data: ResumeData; description: string; close: () => void; saveSource: () => Promise<void>;
}) {
  const navigate = useNavigate();
  const [name, setName] = useState(() => `${title.slice(0, 139)} (Tailored)`);
  const [job, setJob] = useState(description);
  const [summary, setSummary] = useState(data.summary);
  const [applySummary, setApplySummary] = useState(false);
  const [applySkills, setApplySkills] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const report = useMemo(() => analyseResume(data, job), [data, job]);
  const relevant = useMemo(() => {
    const tokens = new Set(report.match.matched);
    return data.hiddenSections?.includes("skills") ? [] : data.skills.filter(skill => resumeWords(skill).some(term => tokens.has(term)));
  }, [data, report.match.matched]);

  async function create() {
    if (active.current) return;
    if (!name.trim()) { setError("Enter a name for the targeted resume."); return; }
    active.current = true;
    setBusy(true);
    setError("");
    try {
      await saveSource();
      const copy = {
        ...data,
        summary: applySummary ? summary : data.summary,
        skills: applySkills ? [...relevant, ...data.skills.filter(skill => !relevant.includes(skill))] : data.skills,
      };
      const { resume } = await apiRequest<{ resume: Resume }>("/api/resumes", {
        method: "POST", body: JSON.stringify({ title: name.trim(), template: copy.design.template, data: copy }),
      });
      navigate(`/editor?id=${encodeURIComponent(resume.id)}`);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Unable to create the tailored resume.");
    } finally {
      active.current = false;
      setBusy(false);
    }
  }

  return <WorkspaceDialog title="Tailor resume" onClose={close} busy={busy} className="wre-check">
    <form className="wre-tailor" aria-busy={busy} onSubmit={event => { event.preventDefault(); void create(); }}>
      <p>Compare the posting with your existing resume and choose which edits to apply to a new copy.</p>
      <label className="wd-field">Name for the new resume<input value={name} maxLength={150} required disabled={busy} onChange={event => setName(event.target.value)} /></label>
      <label className="wre-field">Job description<textarea value={job} maxLength={20_000} rows={5} disabled={busy} onChange={event => setJob(event.target.value)} /></label>
      {job.trim() && <>
        <div className="wre-check-keywords">
          <section><h3>Relevant existing skills</h3>{relevant.length ? <ul>{relevant.map((skill, index) => <li key={index}>{skill}</li>)}</ul> : <p>No listed skill overlaps with the posting terms.</p>}</section>
          <section><h3>Terms to review</h3>{report.match.missing.length ? <ul>{report.match.missing.map(term => <li key={term}>{term}</li>)}</ul> : <p>All extracted terms already occur in the resume.</p>}</section>
        </div>
        <p>Lead with the experience most relevant to the posting. Add a missing term only when it accurately describes work you’ve done.</p>
        {relevant.length > 0 && <label className="wre-tailor-toggle"><input type="checkbox" checked={applySkills} disabled={busy} onChange={event => setApplySkills(event.target.checked)} /> Move relevant existing skills to the top of the copy</label>}
      </>}
      <label className="wre-field">Review or edit the summary for the copy
        <textarea value={summary} rows={4} disabled={busy} onChange={event => { setSummary(event.target.value); setApplySummary(false); }} />
      </label>
      <label className="wre-tailor-toggle"><input type="checkbox" disabled={busy || data.summary === summary} checked={applySummary} onChange={event => setApplySummary(event.target.checked)} /> Apply this edited summary</label>
      {error && <p className="wd-error" role="alert">{error}</p>}
      <footer><button className="wd-control" type="button" disabled={busy} onClick={close}>Cancel</button><button className="websy-button" type="submit" disabled={busy}>{busy ? "Creating…" : "Create tailored copy"}</button></footer>
    </form>
  </WorkspaceDialog>;
}
