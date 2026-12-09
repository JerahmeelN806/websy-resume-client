import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, BriefcaseBusiness, Files, LayoutPanelLeft, List, Mail, Plus, Search, Trash2 } from "lucide-react";
import PublicBrand from "../components/PublicBrand";
import WorkspaceDialog from "../components/WorkspaceDialog";
import { apiRequest } from "../lib/api";
import { usePublicTheme } from "../lib/publicTheme";
import "./applications.css";

const statuses = [
  ["saved", "Saved"], ["applied", "Applied"], ["interviewing", "Interviewing"],
  ["offer_received", "Offer received"], ["rejected", "Rejected"], ["withdrawn", "Withdrawn"],
] as const;
type Status = typeof statuses[number][0];
type Document = { id: string; title: string };
type LetterOption = Document & { applicationId: string | null };
type Application = {
  id: string; company: string; role: string; status: string; notes?: string | null; jobDescription?: string | null;
  jobUrl?: string | null; salary?: string | null; appliedOn?: string | null; interviewOn?: string | null; followUpOn?: string | null;
  resumeId: string | null; resume: Document | null; coverLetters: Document[];
};
type Result = { applications: Application[]; page: number; pages: number; total: number; stats: Record<string, number> };
type Links = { resumes: Document[]; letters: LetterOption[] };
type Dialog = { kind: "create" } | { kind: "edit" | "delete"; application: Application };
const path = "/api/applications";
const errorMessage = (error: unknown) => error instanceof Error ? error.message : "Unable to save this change.";
const fields = [
  ["role", "Job title", 150], ["company", "Company", 120], ["jobUrl", "Job URL", 1500], ["salary", "Salary", 150],
] as const;
const dates = [["appliedOn", "Application date"], ["interviewOn", "Interview date"], ["followUpOn", "Follow-up date"]] as const;

function displayStatus(status: string): Status {
  return statuses.find(([key]) => key === status)?.[0] ??
    (status === "interview" ? "interviewing" : status === "offer" ? "offer_received" : "saved");
}

function JobCard({ application, busy, edit, statusChange, begin, end }: {
  application: Application; busy: boolean; edit: () => void;
  statusChange: (status: Status) => void; begin: () => void; end: () => void;
}) {
  return <article className="wj-card" draggable={!busy} onDragStart={event => {
    event.dataTransfer.setData("text/plain", application.id);
    event.dataTransfer.effectAllowed = "move";
    begin();
  }} onDragEnd={end}>
    <button className="wj-card-title" type="button" onClick={edit}><strong>{application.role}</strong><span>{application.company}</span></button>
    <div className="wj-card-detail">
      {application.followUpOn && <span>Follow up <time dateTime={application.followUpOn}>{application.followUpOn.slice(0, 10)}</time></span>}
      {application.interviewOn && <span>Interview <time dateTime={application.interviewOn}>{application.interviewOn.slice(0, 10)}</time></span>}
      {application.salary && <span>{application.salary}</span>}
      {application.jobUrl && /^https?:\/\//i.test(application.jobUrl) && <a href={application.jobUrl} target="_blank" rel="noopener noreferrer">Job posting <ArrowUpRight size={13} /></a>}
      {application.resume && <Link to={`/editor?id=${encodeURIComponent(application.resume.id)}`}>{application.resume.title}</Link>}
      {application.coverLetters.map(letter => <Link key={letter.id} to={`/cover-letters/${encodeURIComponent(letter.id)}`}>{letter.title}</Link>)}
    </div>
    <label className="wj-card-status"><span className="sr-only">Status for {application.role} at {application.company}</span><select disabled={busy}
      value={displayStatus(application.status)} onChange={event => statusChange(displayStatus(event.target.value))}>
      {statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
  </article>;
}

function ApplicationDialog({ application, close, save, remove, busy, error }: {
  application?: Application; close: () => void; save: (data: object) => void; remove?: () => void; busy: boolean; error: string;
}) {
  const [links, setLinks] = useState<Links>();
  const [linkError, setLinkError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    apiRequest<Links>(path + "/links", { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setLinks(result);
    }).catch((problem: unknown) => {
      if (!controller.signal.aborted) setLinkError(errorMessage(problem));
    });
    return () => controller.abort();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries([...fields.map(([key]) => key), ...dates.map(([key]) => key), "status", "notes", "jobDescription"]
      .map(key => [key, String(form.get(key) ?? "").trim() || null]));
    save({ ...payload, ...(links && { resumeId: form.get("resumeId") || null, coverLetterIds: form.getAll("coverLetterIds") }) });
  }

  return <WorkspaceDialog title={application ? "Edit application" : "Save a job"} onClose={close} busy={busy} className="wj-editor">
    <form onSubmit={submit} aria-busy={busy}>
      <fieldset disabled={busy} className="wj-fields">
        {fields.map(([key, label, maxLength]) => <label key={key} className="wd-field">{label}
          <input name={key} type={key === "jobUrl" ? "url" : "text"} maxLength={maxLength}
            required={key === "role" || key === "company"} defaultValue={application?.[key] ?? ""} />
        </label>)}
        <label className="wd-field">Status
          <select name="status" defaultValue={displayStatus(application?.status ?? "saved")}>{statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        </label>
        {dates.map(([key, label]) => <label key={key} className="wd-field">{label}<input name={key} type="date" defaultValue={application?.[key]?.slice(0, 10)} /></label>)}
        <label className="wd-field wj-wide">Job description<textarea name="jobDescription" maxLength={30_000} rows={5} defaultValue={application?.jobDescription ?? ""} /></label>
        <label className="wd-field wj-wide">Notes<textarea name="notes" maxLength={12_000} rows={4} defaultValue={application?.notes ?? ""} /></label>
        {linkError && <p className="wd-error wj-wide" role="alert">Document links unavailable. {linkError}</p>}
        {links ? <>
          <label className="wd-field wj-wide">Linked resume<select name="resumeId" defaultValue={application?.resumeId ?? ""}>
            <option value="">None</option>{links.resumes.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}
          </select></label>
          {links.letters.length > 0 && <fieldset className="wj-letter-checks wj-wide"><legend>Linked cover letters</legend>
            {links.letters.map(item => <label key={item.id}>
              <input type="checkbox" name="coverLetterIds" value={item.id} defaultChecked={application?.coverLetters.some(letter => letter.id === item.id) ?? false} />
              {item.title}{item.applicationId && item.applicationId !== application?.id ? " (linked elsewhere)" : ""}
            </label>)}
          </fieldset>}
        </> : !linkError && <p className="wj-wide" role="status">Loading document links…</p>}
      </fieldset>
      {error && <p className="wd-error" role="alert">{error}</p>}
      <footer>
        {remove && <button type="button" className="wd-control wd-danger-text wj-remove" disabled={busy} onClick={remove}><Trash2 size={16} /> Delete</button>}
        <button type="button" className="wd-control" disabled={busy} onClick={close}>Cancel</button>
        <button type="submit" className="websy-button" disabled={busy}>{busy ? "Saving…" : "Save application"}</button>
      </footer>
    </form>
  </WorkspaceDialog>;
}

export default function Applications() {
  usePublicTheme();
  const [result, setResult] = useState<Result | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState("recent");
  const [view, setView] = useState<"list" | "board">("board");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mutationError, setMutationError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const drag = useRef<string | null>(null);
  const updating = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ page: String(page), search: search.trim(), sort });
      if (filter) params.set("status", filter);
      apiRequest<Result>(`${path}?${params}`, { signal: controller.signal }).then(response => {
        if (!controller.signal.aborted) setResult(response);
      }).catch((problem: unknown) => {
        if (!controller.signal.aborted) setError(errorMessage(problem));
      }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, search ? 220 : 0);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [filter, page, reload, search, sort]);

  function refresh() { setError(""); setLoading(true); setReload(value => value + 1); }
  function start(next: Dialog | null) { setMutationError(""); setDialog(next); }
  async function mutate(run: () => Promise<void>, message: string) {
    if (updating.current) return;
    updating.current = true;
    setBusy(true);
    setMutationError("");
    setNotice("");
    try { await run(); setNotice(message); refresh(); }
    catch (problem) { setMutationError(errorMessage(problem)); }
    finally { setBusy(false); updating.current = false; }
  }
  function move(application: Application, status: Status) {
    if (application.status === status) return;
    void mutate(async () => {
      await apiRequest(`${path}/${application.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    }, `Moved ${application.role} to ${statuses.find(([value]) => value === status)?.[1]}.`);
  }
  function card(application: Application) {
    return <JobCard key={application.id} application={application} busy={busy} edit={() => start({ kind: "edit", application })}
      statusChange={status => move(application, status)} begin={() => { drag.current = application.id; }} end={() => { drag.current = null; }} />;
  }

  return <main className="websy-public wd-library wj-page">
    <div className="wl-links"><PublicBrand /><nav aria-label="Workspace" className="wj-links">
      <Link to="/dashboard" className="wd-control"><Files size={16} /> Resumes</Link>
      <Link to="/cover-letters" className="wd-control"><Mail size={16} /> Letters</Link>
    </nav></div>
    <header className="wd-heading"><h1>Applications</h1>
      <button className="websy-button" type="button" disabled={busy} onClick={() => start({ kind: "create" })}><Plus size={17} /> Save a job</button>
    </header>
    {result && <dl className="wj-stats" aria-label="Application statistics">{statuses.map(([code, label]) => <div key={code}><dt>{label}</dt><dd>{result.stats[code] ?? 0}</dd></div>)}</dl>}
    <div className="wd-toolbar wj-toolbar">
      <label className="wd-search"><Search size={17} /><input type="search" aria-label="Search applications" maxLength={100} value={search} placeholder="Search by role or company…" onChange={event => {
        setSearch(event.target.value); setPage(1); refresh();
      }} /></label>
      <label className="wd-sort"><select aria-label="Filter applications by status" value={filter} onChange={event => {
        setFilter(event.target.value); setPage(1); refresh();
      }}><option value="">All statuses</option>{statuses.map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
      <label className="wd-sort"><select aria-label="Sort applications" value={sort} onChange={event => {
        setSort(event.target.value); setPage(1); refresh();
      }}><option value="recent">Recently updated</option><option value="company">Company</option><option value="role">Job title</option><option value="follow_up">Follow-up date</option></select></label>
      <div className="wd-view" role="group" aria-label="Application view">
        <button className="wd-icon" type="button" aria-label="Kanban board" aria-pressed={view === "board"} onClick={() => setView("board")}><LayoutPanelLeft size={17} /></button>
        <button className="wd-icon" type="button" aria-label="List view" aria-pressed={view === "list"} onClick={() => setView("list")}><List size={17} /></button>
      </div>
    </div>
    {error && <p className="wd-error" role="alert">{error} <button className="wd-control" type="button" onClick={refresh}>Retry</button></p>}
    {mutationError && !dialog && <p role="alert" className="wd-error">{mutationError}</p>}
    <p role="status" className="wd-notice">{notice}</p>
    <section aria-label="Job applications" aria-busy={loading}>
      {loading ? <p role="status">Loading applications…</p> : result?.applications.length ? (
        view === "board" ? <div className="wj-board" tabIndex={0} aria-label="Application stages">
          {statuses.filter(([code]) => !filter || filter === code).map(([code, label]) => <section key={code} aria-label={label} className="wj-column"
            onDragOver={event => { if (drag.current) event.preventDefault(); }} onDrop={event => {
              if (!drag.current) return;
              event.preventDefault();
              const selected = result.applications.find(item => item.id === drag.current);
              drag.current = null;
              if (selected) move(selected, code);
            }}><h2>{label}</h2>{result.applications.filter(item => displayStatus(item.status) === code).map(card)}</section>)}
        </div> : <div className="wj-list">{result.applications.map(card)}</div>
      ) : !error && <div className="wd-empty"><BriefcaseBusiness size={27} /><h2>{search || filter ? "No matching applications" : "No applications yet"}</h2></div>}
    </section>
    {result && result.pages > 1 && <div className="wl-pagination">
      <button className="wd-control" type="button" disabled={loading || page <= 1} onClick={() => { setPage(page - 1); refresh(); }}>Previous</button>
      <span>Page {page} of {result.pages}</span>
      <button className="wd-control" type="button" disabled={loading || page >= result.pages} onClick={() => { setPage(page + 1); refresh(); }}>Next</button>
    </div>}
    {dialog && dialog.kind !== "delete" && <ApplicationDialog key={dialog.kind === "edit" ? dialog.application.id : "new"}
      application={dialog.kind === "edit" ? dialog.application : undefined} close={() => start(null)} busy={busy} error={mutationError}
      remove={dialog.kind === "edit" ? () => start({ kind: "delete", application: dialog.application }) : undefined}
      save={payload => void mutate(async () => {
        await apiRequest(dialog.kind === "edit" ? `${path}/${dialog.application.id}` : path, {
          method: dialog.kind === "edit" ? "PATCH" : "POST", body: JSON.stringify(payload),
        });
        start(null);
        if (dialog.kind === "create") setPage(1);
      }, "Application saved.")} />}
    {dialog?.kind === "delete" && <WorkspaceDialog title="Delete application" onClose={() => start(null)} busy={busy}>
      <p>Delete the application for <strong>{dialog.application.role}</strong> at {dialog.application.company}?</p>
      {mutationError && <p className="wd-error" role="alert">{mutationError}</p>}
      <footer><button className="wd-control" type="button" disabled={busy} onClick={() => start(null)}>Cancel</button><button className="wd-destructive" type="button" disabled={busy}
        onClick={() => void mutate(async () => { await apiRequest(`${path}/${dialog.application.id}`, { method: "DELETE" }); if (result?.applications.length === 1 && page > 1) setPage(page - 1); start(null); }, "Application deleted.")}>Delete application</button></footer>
    </WorkspaceDialog>}
  </main>;
}
