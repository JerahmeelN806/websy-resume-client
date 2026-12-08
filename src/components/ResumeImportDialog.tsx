import { useEffect, useState } from "react";
import WorkspaceDialog from "./WorkspaceDialog";
import ResumeDocument from "./resume/ResumeDocument";
import { assertResumeSize, importResume } from "../lib/resumeExchange";
import { sectionLabels } from "../lib/resumeSections";
import { extraSectionKeys, type PersonalInfo, type ResumeData, type ResumeItem } from "../types/resume";

const contact: [keyof PersonalInfo, string][] = [
  ["fullName", "Full name"], ["jobTitle", "Job title"], ["email", "Email"],
  ["phone", "Phone"], ["location", "Location"], ["website", "Website"],
];
const experienceFields = [["role", "Role"], ["company", "Company"], ["startDate", "Start"], ["endDate", "End"], ["description", "Description"]] as const;
const educationFields = [["degree", "Degree"], ["school", "School"], ["startDate", "Start"], ["endDate", "End"]] as const;
const extraFields = [["title", "Title"], ["organization", "Organization"], ["date", "Date"], ["description", "Description"]] as const;

function EntryReview<T extends { id: string }>({ title, entries, fields, onChange }: {
  title: string; entries: T[]; fields: readonly (readonly [keyof T, string])[]; onChange: (entries: T[]) => void;
}) {
  if (!entries.length) return null;
  return <details className="wd-import-group"><summary>{title} ({entries.length})</summary>
    {entries.map(entry => <div key={entry.id} className="wd-import-fields">
      {fields.map(([key, label]) => <label className="wd-field" key={String(key)}>{label}
        <textarea rows={key === "description" ? 3 : 1} value={String(entry[key] ?? "")} onChange={event =>
          onChange(entries.map(item => item.id === entry.id ? { ...item, [key]: event.target.value } : item))} />
      </label>)}
      <button type="button" className="wd-control wd-danger-text" onClick={() => onChange(entries.filter(item => item.id !== entry.id))}>Remove entry</button>
    </div>)}
  </details>;
}

export default function ResumeImportDialog({ file, close, save }: {
  file: File; close: () => void; save: (title: string, data: ResumeData) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [data, setData] = useState<ResumeData | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    importResume(file, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setTitle(result.title);
      setNotices(result.notices);
      setData(result.data);
    }).catch((problem: unknown) => {
      if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : "Could not read this resume.");
    });
    return () => controller.abort();
  }, [file]);

  async function submit() {
    if (!data || saving) return;
    setError("");
    setSaving(true);
    try {
      assertResumeSize(data);
      await save(title.trim() || "Imported resume", data);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Unable to save this resume.");
    } finally {
      setSaving(false);
    }
  }

  function change(patch: Partial<ResumeData>) {
    setData(old => old ? { ...old, ...patch } : old);
  }

  return <WorkspaceDialog title="Review imported resume" onClose={close} busy={saving} className="wd-import-dialog">
    <p className="wd-import-filename">{file.name}</p>
    {error && <p className="wd-error" role="alert">{error}</p>}
    {!data && !error && <p role="status">Reading your document…</p>}
    {data && <form onSubmit={event => { event.preventDefault(); void submit(); }} aria-busy={saving}>
      {notices.length > 0 && <ul className="wd-import-notices">{notices.map(notice => <li key={notice}>{notice}</li>)}</ul>}
      <div className="wd-import-review">
        <div className="wd-import-edit">
          <label className="wd-field">Resume name<input required maxLength={150} value={title} onChange={event => setTitle(event.target.value)} /></label>
          <details className="wd-import-group" open><summary>Personal information</summary>
            <div className="wd-import-fields">
              {contact.map(([key, label]) => <label className="wd-field" key={key}>{label}
                <input value={data.personalInfo[key]} onChange={event => change({ personalInfo: { ...data.personalInfo, [key]: event.target.value } })} />
              </label>)}
              <label className="wd-field">Summary<textarea value={data.summary} rows={4} onChange={event => change({ summary: event.target.value })} /></label>
              <label className="wd-field">Skills (one per line)<textarea defaultValue={data.skills.join("\n")} rows={3} onChange={event =>
                change({ skills: event.target.value.split("\n").map(skill => skill.trim()).filter(Boolean) })} /></label>
            </div>
          </details>
          <EntryReview title="Experience" fields={experienceFields} entries={data.experience} onChange={experience => change({ experience })} />
          <EntryReview title="Education" fields={educationFields} entries={data.education} onChange={education => change({ education })} />
          {extraSectionKeys.map(key => <EntryReview<ResumeItem> key={key} title={sectionLabels[key]} fields={extraFields} entries={data.extraSections?.[key] ?? []}
            onChange={entries => change({ extraSections: { ...data.extraSections, [key]: entries } })} />)}
          {data.customSections?.map(section => <EntryReview key={section.id} title={section.title} fields={extraFields} entries={section.items}
            onChange={entries => change({ customSections: data.customSections?.map(item => item.id === section.id ? { ...item, items: entries } : item) })} />)}
        </div>
        <div className="wd-import-preview"><ResumeDocument data={data} links={false} /></div>
      </div>
      <footer><button type="button" className="wd-control" disabled={saving} onClick={close}>Cancel</button>
        <button type="submit" className="websy-button" disabled={saving}>{saving ? "Saving…" : "Save and open"}</button></footer>
    </form>}
  </WorkspaceDialog>;
}
