import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDownWideNarrow, ArrowUpRight, BriefcaseBusiness, Check, ChevronDown, Compass, Copy, Download, FileText, Files, LayoutGrid, List, LogOut, Mail, Monitor, Moon, MoreHorizontal, Pencil, Plus, Search, Share2, Sun, Trash2, Upload, X } from "lucide-react";
import PublicBrand from "../components/PublicBrand";
import ResumeExportDialog from "../components/ResumeExportDialog";
import ResumeDocument from "../components/resume/ResumeDocument";
import ResumeShareDialog from "../components/resume/ResumeShareDialog";
import WorkspaceDialog from "../components/WorkspaceDialog";
import { useAuth } from "../context/useAuth";
import { apiRequest } from "../lib/api";
import { emptyData, normaliseData } from "../lib/normaliseResume";
import { usePublicTheme } from "../lib/publicTheme";
import { resolveTemplate, resumeTemplates } from "../lib/resumeTemplates";
import { templateSample } from "../lib/sampleResume";
import { clearTemplateChoice, readTemplateChoice } from "../lib/templateChoice";
import type { Resume, ResumeData, ResumeTemplate } from "../types/resume";
import "./dashboard.css";

type ResumePage = { resumes: Resume[]; pagination: { page: number; totalPages: number; total: number } };
type View = "grid" | "list";
type DocumentAction = "rename" | "delete" | "export" | "share";
type Action = { kind: DocumentAction; resume: Resume } | { kind: "new" } | { kind: "import"; file: File } | null;
const ResumeImportDialog = lazy(() => import("../components/ResumeImportDialog"));
const shortDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const editorLink = (resume: Resume) => `/editor?id=${encodeURIComponent(resume.id)}`;

function readView(): View {
  try { return localStorage.getItem("websy-library-view") === "list" ? "list" : "grid"; }
  catch { return "grid"; }
}

function Thumbnail({ resume }: { resume: Resume }) {
  const target = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!target.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setVisible(true);
      observer.disconnect();
    }, { rootMargin: "200px" });
    observer.observe(target.current);
    return () => observer.disconnect();
  }, []);
  return <div ref={target} className="wd-thumbnail ws-paper" aria-hidden="true" inert>
    {visible && <ResumeDocument data={normaliseData(resume.data, resume.template)} links={false} />}
  </div>;
}

function ResumeCard({ resume, view, busy, onAction, onDuplicate }: {
  resume: Resume; view: View; busy: boolean;
  onAction: (kind: DocumentAction) => void;
  onDuplicate: () => void;
}) {
  const menuId = `resume-menu-${resume.id}`;
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  function position(x: number, y: number, alignRight: boolean) {
    const panel = menu.current;
    if (!panel) return;
    const width = panel.offsetWidth || 192;
    const height = panel.offsetHeight || 226;
    panel.style.left = `${Math.min(innerWidth - width - 8, Math.max(8, x - (alignRight ? width : 0)))}px`;
    panel.style.top = `${Math.min(innerHeight - height - 8, Math.max(8, y))}px`;
  }

  useEffect(() => {
    const close = () => { if (menu.current?.matches(":popover-open")) menu.current.hidePopover(); };
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, []);

  function choose(action: () => void) {
    menu.current?.hidePopover();
    action();
  }

  return <article className="wd-card" onContextMenu={(event) => {
    if (busy || event.target === trigger.current || menu.current?.contains(event.target as Node)) return;
    event.preventDefault();
    menu.current?.showPopover({ source: trigger.current ?? undefined });
    position(event.clientX, event.clientY, false);
    menu.current?.querySelector("a")?.focus();
  }}>
    <Link className="wd-card-link" to={editorLink(resume)}>
      {view === "grid" ? <Thumbnail resume={resume} /> : <span className="wd-row-icon"><FileText size={19} /></span>}
      <span className="wd-card-details">
        <span className="wd-card-name" dir="auto">{resume.title}</span>
        <span className="wd-card-meta">Resume <span aria-hidden="true">·</span> <time dateTime={resume.updatedAt}>{shortDate.format(new Date(resume.updatedAt))}</time></span>
      </span>
    </Link>
    <button ref={trigger} type="button" className="wd-card-more wd-icon" popoverTarget={menuId}
      aria-label={`Actions for ${resume.title}`} disabled={busy} onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        position(rect.right, rect.bottom + 5, true);
      }}><MoreHorizontal size={19} /></button>
    <div ref={menu} className="wd-popover" id={menuId} popover="auto" aria-label={`Actions for ${resume.title}`}>
      <Link to={editorLink(resume)} onClick={() => menu.current?.hidePopover()}><ArrowUpRight size={16} /> Open</Link>
      <button type="button" onClick={() => choose(() => onAction("rename"))}><Pencil size={16} /> Rename</button>
      <button type="button" onClick={() => choose(onDuplicate)}><Copy size={16} /> Duplicate</button>
      <button type="button" onClick={() => choose(() => onAction("export"))}><Download size={16} /> Download PDF</button>
      <button type="button" onClick={() => choose(() => onAction("share"))}><Share2 size={16} /> Share</button>
      <button type="button" className="wd-danger-text" onClick={() => choose(() => onAction("delete"))}><Trash2 size={16} /> Delete</button>
    </div>
  </article>;
}

function Account({ name, email, logout }: { name: string; email?: string; logout: () => Promise<void> }) {
  const { theme, setTheme } = usePublicTheme();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const formats = [{ key: "light", icon: Sun, label: "Light" }, { key: "dark", icon: Moon, label: "Dark" }, { key: "system", icon: Monitor, label: "System" }] as const;
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => word.charAt(0)).join("").toUpperCase() || "W";
  return <>
    <button className="wd-account" type="button" aria-haspopup="dialog" aria-label="Account and appearance" onClick={() => setOpen(true)}>
      <span className="wd-avatar">{initials}</span>
      <span className="wd-account-copy"><strong>{name}</strong><small>Appearance & account</small></span>
      <ChevronDown size={15} className="wd-account-chevron" />
    </button>
    {open && <WorkspaceDialog title="Account" onClose={() => setOpen(false)} busy={signingOut}>
      <div className="wd-account-identity"><span className="wd-avatar">{initials}</span><div><strong>{name}</strong>{email && <p>{email}</p>}</div></div>
      <fieldset className="wd-appearance">
        <legend>Appearance</legend>
        {formats.map(({ key, icon: Icon, label }) => <label key={key}>
          <input type="radio" name="appearance" checked={theme === key} onChange={() => setTheme(key)} />
          <Icon size={17} /> {label} {theme === key && <Check size={15} />}
        </label>)}
      </fieldset>
      {signOutError && <p role="alert" className="wd-error">{signOutError}</p>}
      <footer><Link to="/settings" className="wd-control">Settings</Link><button type="button" className="wd-control" disabled={signingOut} onClick={() => {
        setSignOutError(""); setSigningOut(true);
        void logout().catch(() => setSignOutError("Unable to sign out. Try again.")).finally(() => setSigningOut(false));
      }}><LogOut size={16} /> Log out</button></footer>
    </WorkspaceDialog>}
  </>;
}

export default function Dashboard() {
  usePublicTheme();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [result, setResult] = useState<ResumePage | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [mutationError, setMutationError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState<Action>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("updated_desc");
  const [view, setView] = useState<View>(readView);
  const [templateChoice, setTemplateChoice] = useState(readTemplateChoice);
  const [template, setTemplate] = useState<ResumeTemplate>(() => readTemplateChoice() ?? resolveTemplate(user?.preferences?.defaultTemplate) ?? emptyData().design.template);
  const search = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const mutation = useRef(false);

  const load = useCallback(async (nextPage = 1) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(nextPage === 1);
    setLoadingMore(nextPage > 1);
    setLoadError("");
    try {
      const params = new URLSearchParams({ page: String(nextPage), limit: "12", search: query.trim(), sort });
      const response = await apiRequest<ResumePage>(`/api/resumes?${params}`, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setResult(previous => ({
        ...response,
        resumes: nextPage > 1 && previous
          ? [...new Map([...previous.resumes, ...response.resumes].map(resume => [resume.id, resume])).values()]
          : response.resumes,
      }));
    } catch (error) {
      if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "Unable to load resumes.");
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [query, sort]);
  const loadCurrent = useRef(load);
  useEffect(() => {
    loadCurrent.current = load;
    const timer = window.setTimeout(() => void load(), query ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
      request.current?.abort();
    };
  }, [load, query]);

  function selectView(next: View) {
    setView(next);
    try { localStorage.setItem("websy-library-view", next); } catch { /* This visit still remembers the view. */ }
  }

  async function change(run: () => Promise<void>) {
    if (mutation.current) return;
    mutation.current = true;
    setMutationError("");
    setNotice("");
    setBusy(true);
    try { await run(); }
    catch (error) { setMutationError(error instanceof Error ? error.message : "Unable to save your change."); }
    finally { mutation.current = false; setBusy(false); }
  }

  function open(next: Action) {
    setMutationError("");
    setAction(next);
  }

  function create(useSample = false) {
    void change(async () => {
      const source = useSample ? templateSample : emptyData();
      const data = { ...source, design: { ...source.design, template, paperSize: user?.preferences?.paperSize ?? "A4" } };
      const { resume } = await apiRequest<{ resume: Resume }>("/api/resumes", {
        method: "POST", body: JSON.stringify({ title: useSample ? "Sample resume" : "Untitled resume", template, data }),
      });
      clearTemplateChoice();
      navigate(editorLink(resume));
    });
  }

  function update(event: FormEvent<HTMLFormElement>, selected: NonNullable<Action>) {
    event.preventDefault();
    if (selected.kind !== "rename" && selected.kind !== "delete") return;
    const title = String(new FormData(event.currentTarget).get("title") ?? "").trim();
    if (selected.kind === "rename" && !title) { setMutationError("Enter a resume name."); return; }
    void change(async () => {
      await apiRequest(`/api/resumes/${encodeURIComponent(selected.resume.id)}`, {
        method: selected.kind === "rename" ? "PATCH" : "DELETE",
        ...(selected.kind === "rename" ? { body: JSON.stringify({ title }) } : {}),
      });
      setAction(null);
      setNotice(selected.kind === "rename" ? "Resume renamed." : "Resume deleted.");
      await loadCurrent.current();
    });
  }

  function duplicate(resume: Resume) {
    void change(async () => {
      await apiRequest(`/api/resumes/${encodeURIComponent(resume.id)}/duplicate`, { method: "POST" });
      setNotice("Resume duplicated.");
      await loadCurrent.current();
    });
  }

  const account = <Account name={user?.name || "Your account"} email={user?.email} logout={logout} />;
  const hasMore = result && result.pagination.page < result.pagination.totalPages;
  return <div className="websy-public wd-shell">
    <a className="wd-skip" href="#document-library">Skip to documents</a>
    <nav aria-label="Workspace" className="wd-sidebar">
      <PublicBrand />
      <button type="button" className="wd-sidebar-search" aria-label="Focus resume search" onClick={() => search.current?.focus()}><Search size={17} /><span>Find a resume</span></button>
      <Link className="wd-nav-current" to="/dashboard" aria-current="page" aria-label="Documents"><Files size={19} /><span>Documents</span></Link>
      <Link className="wd-sidebar-search" to="/cover-letters" aria-label="Cover letters"><Mail size={19} /><span>Cover letters</span></Link>
      <Link className="wd-sidebar-search" to="/applications" aria-label="Applications"><BriefcaseBusiness size={19} /><span>Applications</span></Link>
      <Link className="wd-sidebar-search" to="/career" aria-label="Career"><Compass size={19} /><span>Career</span></Link>
      <div className="wd-sidebar-account">{account}</div>
    </nav>
    <main id="document-library" className="wd-library" tabIndex={-1}>
      <header className="wd-heading">
        <h1>Documents</h1>
        <button type="button" className="websy-button wd-new" aria-label="New resume" onClick={() => open({ kind: "new" })}><Plus size={19} /><span>New resume</span></button>
      </header>
      <div className="wd-library-line"><span>Resumes</span></div>
      {templateChoice && <div className="wd-template-choice">
        <button type="button" className="wd-control" onClick={() => { setTemplate(templateChoice); open({ kind: "new" }); }}>Use {templateChoice} template</button>
        <button type="button" className="wd-icon" aria-label="Dismiss selected template" onClick={() => { clearTemplateChoice(); setTemplateChoice(null); }}><X size={17} /></button>
      </div>}
      <div className="wd-toolbar">
        <label className="wd-search"><Search size={17} /><input ref={search} type="search" aria-label="Search resumes" maxLength={100} placeholder="Search resumes…" value={query} onChange={event => { setQuery(event.target.value); setLoading(true); }} /></label>
        <label className="wd-sort"><ArrowDownWideNarrow size={17} /><select aria-label="Sort resumes" value={sort} onChange={event => { setSort(event.target.value); setLoading(true); }}>
          <option value="updated_desc">Recently edited</option><option value="updated_asc">Oldest edited</option>
          <option value="name_asc">Name (A–Z)</option><option value="name_desc">Name (Z–A)</option><option value="created_desc">Newest first</option>
        </select></label>
        <div className="wd-view" role="group" aria-label="Resume layout">
          <button type="button" className="wd-icon" aria-label="Grid view" aria-pressed={view === "grid"} onClick={() => selectView("grid")}><LayoutGrid size={17} /></button>
          <button type="button" className="wd-icon" aria-label="List view" aria-pressed={view === "list"} onClick={() => selectView("list")}><List size={18} /></button>
        </div>
      </div>
      {notice && <p className="wd-notice" role="status">{notice}</p>}
      {mutationError && !action && <p className="wd-error" role="alert">{mutationError}</p>}
      {loadError && <div className="wd-error" role="alert">{loadError} <button type="button" className="wd-control" onClick={() => void load(loadingMore ? (result?.pagination.page ?? 0) + 1 : 1)}>Retry</button></div>}
      <section aria-label="Resume library" aria-busy={loading || loadingMore}>
        {loading ? <div className={`wd-results wd-${view}`} aria-hidden="true">
          {Array.from({ length: 4 }, (_, index) => <div key={index} className="wd-skeleton"><div /><span /></div>)}
        </div> : result?.resumes.length ? <>
          {view === "list" && <div className="wd-list-heading" aria-hidden="true"><span>Name</span><span>Last edited</span></div>}
          <div key={view} className={`wd-results wd-${view}`}>
            {result.resumes.map(resume => <ResumeCard key={resume.id} resume={resume} view={view} busy={busy} onAction={kind => open({ kind, resume })} onDuplicate={() => duplicate(resume)} />)}
          </div>
        </> : !loadError && <div className="wd-empty">
          <span className="wd-empty-icon">{query.trim() ? <Search size={25} /> : <FileText size={25} />}</span>
          <h2>{query.trim() ? "No matching resumes" : "Your resumes will appear here"}</h2>
          <p>{query.trim() ? "Try a different name or clear your search." : "Start with a blank resume or explore a sample."}</p>
          {query.trim()
            ? <button type="button" className="wd-control" onClick={() => { setQuery(""); search.current?.focus(); }}>Clear search</button>
            : <button type="button" className="websy-button" onClick={() => open({ kind: "new" })}><Plus size={17} /> New resume</button>}
        </div>}
      </section>
      {!loading && hasMore && <div className="wd-more"><button type="button" className="wd-control" disabled={loadingMore || busy} onClick={() => void load(result.pagination.page + 1)}>{loadingMore ? "Loading…" : "Load more resumes"}</button><p>{result.resumes.length} of {result.pagination.total} resumes</p></div>}
    </main>
    <nav aria-label="Mobile workspace" className="wd-mobile-nav">
      <Link to="/dashboard" aria-current="page"><Files size={20} /> Documents</Link>
      <Link to="/cover-letters"><Mail size={20} /> Letters</Link>
      <Link to="/applications"><BriefcaseBusiness size={20} /> Jobs</Link>
      <Link to="/career"><Compass size={20} /> Career</Link>
      <button type="button" onClick={() => open({ kind: "new" })}><Plus size={22} /> New</button>
      {account}
    </nav>
    {action?.kind === "new" && <WorkspaceDialog title="New resume" onClose={() => setAction(null)} busy={busy}>
      <label className="wd-field">Template<select value={template} onChange={event => {
        const next = resumeTemplates.find(item => item === event.target.value);
        if (next) setTemplate(next);
      }}>{resumeTemplates.map(item => <option key={item}>{item}</option>)}</select></label>
      <div className="wd-import-picker" onDragOver={event => { if (!busy) event.preventDefault(); }}
        onDrop={event => {
          event.preventDefault();
          const file = event.dataTransfer.files[0];
          if (file && !busy) open({ kind: "import", file });
        }}>
        <input ref={fileInput} type="file" accept=".pdf,.docx,.json" hidden onChange={event => {
          const file = event.target.files?.[0];
          if (file) open({ kind: "import", file });
        }} />
        <button className="wd-control" type="button" disabled={busy} onClick={() => fileInput.current?.click()}><Upload size={17} /> Import a resume</button>
        <span>Drop or choose a PDF, DOCX, or JSON file.</span>
      </div>
      {mutationError && <p className="wd-error" role="alert">{mutationError}</p>}
      <footer><button type="button" className="wd-control" disabled={busy} onClick={() => create(true)}>Use sample</button><button type="button" className="websy-button" disabled={busy} onClick={() => create()}>{busy ? "Creating…" : "Start blank"}</button></footer>
    </WorkspaceDialog>}
    {(action?.kind === "rename" || action?.kind === "delete") && <WorkspaceDialog title={action.kind === "rename" ? "Rename resume" : "Delete resume"} onClose={() => setAction(null)} busy={busy}>
      <form onSubmit={event => update(event, action)} aria-busy={busy}>
        {action.kind === "rename" ? <label className="wd-field">Resume name<input name="title" defaultValue={action.resume.title} required maxLength={150} disabled={busy} autoFocus /></label>
          : <p>Delete <strong>{action.resume.title}</strong>? This removes the resume permanently.</p>}
        {mutationError && <p className="wd-error" role="alert">{mutationError}</p>}
        <footer><button type="button" className="wd-control" autoFocus={action.kind === "delete"} disabled={busy} onClick={() => setAction(null)}>Cancel</button><button type="submit" className={action.kind === "delete" ? "wd-destructive" : "websy-button"} disabled={busy}>{busy ? "Saving…" : action.kind === "delete" ? "Delete resume" : "Save name"}</button></footer>
      </form>
    </WorkspaceDialog>}
    {action?.kind === "export" && (() => {
      const data = normaliseData(action.resume.data, action.resume.template);
      return <ResumeExportDialog resumeId={action.resume.id}
        initialPaperSize={data.design.paperSize} editable={{ title: action.resume.title, data }}
        name={data.personalInfo.fullName.trim() || action.resume.title} onClose={() => setAction(null)} />;
    })()}
    {action?.kind === "share" && <ResumeShareDialog id={action.resume.id} close={() => setAction(null)} />}
    {action?.kind === "import" && <Suspense fallback={<WorkspaceDialog title="Import resume" onClose={() => setAction({ kind: "new" })}><p role="status">Opening importer…</p></WorkspaceDialog>}>
      <ResumeImportDialog file={action.file} close={() => setAction({ kind: "new" })} save={async (title: string, data: ResumeData) => {
        const { resume } = await apiRequest<{ resume: Resume }>("/api/resumes", {
          method: "POST", body: JSON.stringify({ title, template: data.design.template, data }),
        });
        navigate(editorLink(resume));
      }} />
    </Suspense>}
  </div>;
}
