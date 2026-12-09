import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BriefcaseBusiness, Copy, Download, FileText, Files, PenLine, Plus, Trash2 } from "lucide-react";
import PublicBrand from "../components/PublicBrand";
import WorkspaceDialog from "../components/WorkspaceDialog";
import ResumeExportDialog from "../components/ResumeExportDialog";
import LetterDocument from "../components/resume/LetterDocument";
import RichTextField from "../components/resume/RichTextField";
import AssistantDialog from "../components/resume/AssistantDialog";
import { apiRequest } from "../lib/api";
import { layoutLabels, letterLayouts, normaliseLetter } from "../lib/coverLetter";
import type { CoverLetter, LetterData, LetterField } from "../lib/coverLetter";
import { usePublicTheme } from "../lib/publicTheme";
import "./coverLetters.css";

const path = "/api/cover-letters";
const messages = (error: unknown) => error instanceof Error ? error.message : "Unable to save the cover letter.";
type Links = { resumes: { id: string; title: string }[]; applications: { id: string; role: string; company: string }[] };
const editorLink = (id: string) => `/cover-letters/${encodeURIComponent(id)}`;
const inputGroups: { label: string; fields: [LetterField, string][] }[] = [
  { label: "Sender", fields: [["name", "Full name"], ["email", "Email"], ["phone", "Phone"], ["location", "Location"]] },
  { label: "Recipient", fields: [["company", "Company"], ["manager", "Hiring manager"], ["role", "Target role"], ["date", "Letter date"]] },
  { label: "Message", fields: [["salutation", "Greeting"], ["closing", "Closing"]] },
];

export default function CoverLetters() {
  usePublicTheme();
  const { id } = useParams();
  return id ? <LetterEditor key={id} id={id} /> : <LetterLibrary />;
}

function LetterLibrary() {
  const navigate = useNavigate();
  const [letters, setLetters] = useState<CoverLetter[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<CoverLetter | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ page: String(page), search: query.trim() });
      apiRequest<{ letters: CoverLetter[]; totalPages: number }>(`${path}?${params}`, { signal: controller.signal }).then(result => {
        if (controller.signal.aborted) return;
        setLetters(result.letters);
        setTotal(result.totalPages);
      }).catch((problem: unknown) => {
        if (!controller.signal.aborted) setError(messages(problem));
      }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, query ? 200 : 0);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [query, page, reload]);

  function refresh() {
    setLoading(true);
    setError("");
    setReload(value => value + 1);
  }

  async function mutate(action: () => Promise<void>) {
    if (busy) return;
    setError("");
    setBusy(true);
    try { await action(); }
    catch (error) { setError(messages(error)); }
    finally { setBusy(false); }
  }

  return <main className="websy-public wd-library wl-library">
    <div className="wl-links"><PublicBrand /><nav className="wj-links" aria-label="Workspace">
      <Link to="/dashboard" className="wd-control"><Files size={16} /> Resumes</Link>
      <Link to="/applications" className="wd-control"><BriefcaseBusiness size={16} /> Jobs</Link>
    </nav></div>
    <header className="wd-heading">
      <h1>Cover letters</h1>
      <button className="websy-button" type="button" disabled={busy} onClick={() => void mutate(async () => {
        const { letter } = await apiRequest<{ letter: CoverLetter }>(path, {
          method: "POST", body: JSON.stringify({ title: "Untitled cover letter", data: normaliseLetter(null) }),
        });
        navigate(editorLink(letter.id));
      })}><Plus size={17} /> New letter</button>
    </header>
    <label className="wd-field wl-search">Search cover letters<input type="search" value={query} maxLength={100} onChange={event => {
      setQuery(event.target.value); setPage(1); refresh();
    }} /></label>
    {error && !deleting && <p role="alert" className="wd-error">{error} <button className="wd-control" type="button" onClick={refresh}>Retry</button></p>}
    {loading ? <p role="status">Loading cover letters…</p> : letters.length === 0 && !error ? <div className="wd-empty"><FileText size={26} /><h2>{query ? "No matching cover letters" : "No cover letters yet"}</h2></div>
      : <div className="wl-list">
        {letters.map(letter => <article key={letter.id} className="wl-list-row">
          <Link to={editorLink(letter.id)}><PenLine size={17} /> <strong>{letter.title}</strong></Link>
          <button type="button" className="wd-icon" aria-label={`Duplicate ${letter.title}`} disabled={busy} onClick={() => void mutate(async () => {
            const result = await apiRequest<{ letter: CoverLetter }>(`${path}/${letter.id}/duplicate`, { method: "POST" });
            navigate(editorLink(result.letter.id));
          })}><Copy size={17} /></button>
          <button type="button" className="wd-icon wd-danger-text" aria-label={`Delete ${letter.title}`} disabled={busy} onClick={() => { setError(""); setDeleting(letter); }}><Trash2 size={17} /></button>
        </article>)}
      </div>}
    {total > 1 && <div className="wl-pagination">
      <button type="button" className="wd-control" disabled={page <= 1 || loading} onClick={() => { setPage(page - 1); refresh(); }}>Previous</button>
      <span>Page {page} of {total}</span>
      <button type="button" className="wd-control" disabled={page >= total || loading} onClick={() => { setPage(page + 1); refresh(); }}>Next</button>
    </div>}
    {deleting && <WorkspaceDialog title="Delete cover letter" busy={busy} onClose={() => setDeleting(null)}>
      <p>Delete <strong>{deleting.title}</strong>? This removes the letter permanently.</p>
      {error && <p role="alert" className="wd-error">{error}</p>}
      <footer><button className="wd-control" type="button" disabled={busy} onClick={() => setDeleting(null)}>Cancel</button>
        <button className="wd-destructive" type="button" disabled={busy} onClick={() => void mutate(async () => {
          await apiRequest(`${path}/${deleting.id}`, { method: "DELETE" });
          setDeleting(null);
          if (letters.length === 1 && page > 1) setPage(page - 1);
          refresh();
        })}>Delete cover letter</button></footer>
    </WorkspaceDialog>}
  </main>;
}

function LetterEditor({ id }: { id: string }) {
  const url = `${path}/${encodeURIComponent(id)}`;
  const [letter, setLetter] = useState<CoverLetter | null>(null);
  const [links, setLinks] = useState<Links | null>(null);
  const [loadError, setLoadError] = useState("");
  const [linkError, setLinkError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [persisted, setPersisted] = useState("");
  const [saving, setSaving] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [exporting, setExporting] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [page, setPage] = useState<"write" | "preview">("write");
  const queue = useRef(Promise.resolve());
  const saved = useRef("");
  const active = useRef(false);
  const snapshot = letter ? JSON.stringify({ title: letter.title, data: letter.data, resumeId: letter.resumeId, applicationId: letter.applicationId }) : "";

  useEffect(() => {
    const controller = new AbortController();
    active.current = true;
    const connection = () => setOnline(navigator.onLine);
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    apiRequest<{ letter: CoverLetter }>(url, { signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return;
      const data = normaliseLetter(result.letter.data);
      const { title, resumeId, applicationId } = result.letter;
      const payload = JSON.stringify({ title, data, resumeId, applicationId });
      saved.current = payload;
      setPersisted(payload);
      setLetter({ ...result.letter, data });
    }).catch((problem: unknown) => { if (!controller.signal.aborted) setLoadError(messages(problem)); });
    apiRequest<Links>(path + "/links", { signal: controller.signal }).then(setLinks)
      .catch((problem: unknown) => { if (!controller.signal.aborted) setLinkError(messages(problem)); });
    return () => {
      active.current = false;
      controller.abort();
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
    };
  }, [url]);

  const save = useCallback((payload: string) => {
    queue.current = queue.current.then(async () => {
      if (!active.current || payload === saved.current) return;
      setSaving(true);
      setSaveError("");
      try {
        await apiRequest(url, { method: "PATCH", body: payload });
        if (active.current) { saved.current = payload; setPersisted(payload); }
      } catch (error) { if (active.current) setSaveError(messages(error)); }
      finally { if (active.current) setSaving(false); }
    });
    return queue.current;
  }, [url]);

  const unsaved = Boolean(snapshot && (snapshot !== persisted || saving));
  useEffect(() => {
    if (!snapshot || !online) return;
    const timer = window.setTimeout(() => void save(snapshot), 800);
    return () => window.clearTimeout(timer);
  }, [save, snapshot, online]);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const update = (patch: Partial<CoverLetter>) => setLetter(current => current ? { ...current, ...patch } : current);
  const change = (patch: Partial<LetterData>) => setLetter(current => current ? { ...current, data: { ...current.data, ...patch } } : current);
  if (!letter) return <main className="websy-public wre-message"><Link className="wre-link" to="/cover-letters">← Cover letters</Link>
    <p role={loadError ? "alert" : "status"}>{loadError || "Loading cover letter…"}</p></main>;
  return <main className="websy-public wl-editor" data-view={page}>
    <header className="wre-header">
      <Link to="/cover-letters" className="wre-icon" aria-label="Back to cover letters" onClick={event => {
        if (unsaved && !window.confirm("Leave this letter with unsaved changes?")) event.preventDefault();
      }}><ArrowLeft size={18} /></Link>
      <div className="wre-title"><input maxLength={150} value={letter.title} onChange={event => update({ title: event.target.value })} aria-label="Cover letter title" />
        <div className="wre-save"><span role="status">{!online ? "Offline" : saving ? "Saving…" : saveError ? "Couldn’t save" : unsaved ? "Changes pending…" : "Saved"}</span>
          {saveError && online && <button className="wre-link" type="button" onClick={() => void save(snapshot)}>Retry save</button>}</div>
      </div>
      <button className="websy-button" type="button" onClick={() => setExporting(true)}><Download size={17} /> Export</button>
    </header>
    <div className="wl-workspace">
      <aside className="wre-panel wl-fields" aria-label="Edit cover letter">
        <button type="button" className="wd-control" onClick={() => setAssistantOpen(true)}>Writing assistant</button>
        {saveError && <p role="alert" className="wd-error">{saveError}</p>}
        {inputGroups.map(({ label, fields }) => <details className="wre-section" key={label} open={label === "Sender"}>
          <summary className="wre-section-toggle">{label}</summary>
          <div className="wre-section-content">{fields.map(([key, title]) => <label className="wre-field" key={key}>{title}
            <input maxLength={200} value={letter.data[key]} onChange={event => change({ [key]: event.target.value })} />
          </label>)}
          {label === "Message" && <RichTextField label="Letter body" rows={12} value={letter.data.body} onChange={body => change({ body: body.slice(0, 18_000) })} />}</div>
        </details>)}
        <details className="wre-section" open><summary className="wre-section-toggle">Design and links</summary>
          <div className="wre-section-content">
            <label className="wre-field">Layout<select value={letter.data.layout} onChange={event => {
              const selection = letterLayouts.find(layout => layout === event.target.value);
              if (selection) change({ layout: selection });
            }}>{letterLayouts.map(layout => <option key={layout} value={layout}>{layoutLabels[layout]}</option>)}</select></label>
            <label className="wre-field">Typography<select value={letter.data.typeface} onChange={event => change({ typeface: event.target.value === "serif" ? "serif" : "sans" })}>
              <option value="sans">Sans serif</option><option value="serif">Serif</option></select></label>
            <label className="wre-field">Accent <input type="color" value={letter.data.accent} onChange={event => change({ accent: event.target.value })} /></label>
            {linkError && <p role="alert" className="wd-error">{linkError}</p>}
            <label className="wre-field">Linked resume<select value={letter.resumeId ?? ""} disabled={!links} onChange={event => update({ resumeId: event.target.value || null })}>
              <option value="">None</option>{links?.resumes.map(resume => <option value={resume.id} key={resume.id}>{resume.title}</option>)}</select></label>
            <label className="wre-field">Linked application<select value={letter.applicationId ?? ""} disabled={!links} onChange={event => update({ applicationId: event.target.value || null })}>
              <option value="">None</option>{links?.applications.map(application => <option value={application.id} key={application.id}>{application.role} · {application.company}</option>)}</select></label>
          </div>
        </details>
      </aside>
      <section className="wl-preview" aria-label="Live cover letter preview"><div className="wl-paper"><LetterDocument data={letter.data} /></div></section>
    </div>
    <nav className="wl-tabs" aria-label="Cover letter views">
      <button className="wd-control" type="button" aria-pressed={page === "write"} onClick={() => setPage("write")}><PenLine size={16} /> Write</button>
      <button className="wd-control" type="button" aria-pressed={page === "preview"} onClick={() => setPage("preview")}><FileText size={16} /> Page</button>
    </nav>
    {exporting && <ResumeExportDialog resumeId={id} name={letter.title} letter={letter.data} onClose={() => setExporting(false)} beforeExport={async () => {
      await save(snapshot);
      if (saved.current !== snapshot) throw new Error("Your latest changes could not be saved.");
    }} />}
    {assistantOpen && <AssistantDialog task="letter" starter={letter.data.body} close={() => setAssistantOpen(false)} applyLabel="Apply to cover letter"
      apply={body => change({ body })} />}
  </main>;
}
