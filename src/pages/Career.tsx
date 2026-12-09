import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { Bookmark, BriefcaseBusiness, Files, Mic, Plus } from "lucide-react";
import PublicBrand from "../components/PublicBrand";
import WorkspaceDialog from "../components/WorkspaceDialog";
import { achievementPath, useAchievements } from "../hooks/useAchievements";
import { apiRequest } from "../lib/api";
import { categories, categoryLabel, interviewChecklist, interviewQuestions } from "../lib/career";
import type { Achievement, Answer, InterviewData, InterviewPlan } from "../lib/career";
import { usePublicTheme } from "../lib/publicTheme";
import "./career.css";

const interviewPath = "/api/career/interviews";
type AppSelect = { id: string; role: string; company: string };
type PlanList = { plans: Omit<InterviewPlan, "data">[]; applications: AppSelect[]; pages: number };
const message = (error: unknown) => error instanceof Error ? error.message : "Unable to save this change.";
const startPlan = (): InterviewPlan => ({ id: "", title: "", applicationId: null, data: { notes: "", checklist: [], answers: [] }, updatedAt: "" });

export default function Career() {
  usePublicTheme();
  const [tab, setTab] = useState<"achievements" | "interviews">("achievements");
  return <main className="websy-public wd-library wc-page">
    <div className="wl-links"><PublicBrand /><nav className="wj-links" aria-label="Workspace">
      <Link className="wd-control" to="/dashboard"><Files size={16} /> Resumes</Link>
      <Link className="wd-control" to="/applications"><BriefcaseBusiness size={16} /> Jobs</Link>
    </nav></div>
    <header className="wd-heading"><h1>Career</h1></header>
    <div className="wd-view wc-tabs" role="group" aria-label="Career views">
      <button type="button" className="wd-control" aria-pressed={tab === "achievements"} onClick={() => setTab("achievements")}><Bookmark size={16} /> Achievements</button>
      <button type="button" className="wd-control" aria-pressed={tab === "interviews"} onClick={() => setTab("interviews")}><Mic size={16} /> Interview prep</button>
    </div>
    {tab === "achievements" ? <Achievements /> : <Interviews />}
  </main>;
}

function Pagination({ page, pages, go }: { page: number; pages: number; go: (page: number) => void }) {
  if (pages <= 1) return null;
  return <div className="wl-pagination">
    <button className="wd-control" type="button" disabled={page <= 1} onClick={() => go(page - 1)}>Previous</button>
    <span>Page {page} of {pages}</span>
    <button className="wd-control" type="button" disabled={page >= pages} onClick={() => go(page + 1)}>Next</button>
  </div>;
}

function Achievements() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [dialog, setDialog] = useState<{ entry?: Achievement; remove?: boolean } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const underway = useRef(false);
  const { result, error: loadError, loading } = useAchievements(query, category, page, refresh);

  function change(next: typeof dialog) { setError(""); setDialog(next); }
  async function save(options: RequestInit, id?: string) {
    if (underway.current) return;
    underway.current = true;
    setBusy(true);
    setError("");
    try {
      await apiRequest(id ? `${achievementPath}/${id}` : achievementPath, options);
      setDialog(null);
      if (options.method === "POST") setPage(1);
      if (options.method === "DELETE" && result?.entries.length === 1 && page > 1) setPage(page - 1);
      setRefresh(value => value + 1);
    } catch (problem) { setError(message(problem)); }
    finally { underway.current = false; setBusy(false); }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = dialog?.entry?.id;
    void save({ method: id ? "PATCH" : "POST", body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) }, id);
  }

  return <section aria-label="Achievements">
    <div className="wc-heading"><h2>Achievements library</h2><button type="button" className="websy-button" onClick={() => change({})}><Plus size={16} /> New entry</button></div>
    <div className="wc-filters">
      <label className="wd-field">Search<input type="search" value={query} maxLength={100} onChange={event => { setQuery(event.target.value); setPage(1); }} /></label>
      <label className="wd-field">Category<select value={category} onChange={event => { setCategory(event.target.value); setPage(1); }}>
        <option value="">All categories</option>{categories.map(([code, title]) => <option key={code} value={code}>{title}</option>)}
      </select></label>
    </div>
    {loading ? <p role="status">Loading your library…</p> : loadError
      ? <p role="alert">{loadError} <button type="button" className="wd-control" onClick={() => setRefresh(value => value + 1)}>Retry</button></p>
      : result?.entries.length ? <div className="wc-entries">{result.entries.map(entry => <article key={entry.id}>
        <div><p>{categoryLabel(entry.category)}</p><h3>{entry.title}</h3><p className="wc-entry-body">{entry.content}</p></div>
        <button type="button" className="wd-control" aria-label={`Edit ${entry.title}`} onClick={() => change({ entry })}>Edit</button>
      </article>)}</div> : <div className="wd-empty"><Bookmark size={22} /><h2>{query || category ? "No matching entries" : "No saved achievements yet"}</h2></div>}
    {result && <Pagination page={page} pages={result.pages} go={setPage} />}
    {dialog && <WorkspaceDialog title={dialog.remove ? "Delete career entry" : dialog.entry ? "Edit career entry" : "New career entry"} onClose={() => change(null)} busy={busy} className="wc-dialog">
      {dialog.remove && dialog.entry ? <>
        <p>Remove <strong>{dialog.entry.title}</strong> from the library?</p>
        {error && <p className="wd-error" role="alert">{error}</p>}
        <footer><button className="wd-control" type="button" onClick={() => change(null)} disabled={busy}>Cancel</button>
          <button className="wd-destructive" type="button" disabled={busy} onClick={() => void save({ method: "DELETE" }, dialog.entry?.id)}>Delete entry</button></footer>
      </> : <form className="wc-form" onSubmit={submit}>
        <label className="wd-field">Category<select name="category" defaultValue={dialog.entry?.category ?? "achievement"} disabled={busy}>
          {categories.map(([code, title]) => <option key={code} value={code}>{title}</option>)}</select></label>
        <label className="wd-field">Title<input name="title" required maxLength={150} defaultValue={dialog.entry?.title} disabled={busy} /></label>
        <label className="wd-field">Details<textarea name="content" maxLength={6000} rows={5} defaultValue={dialog.entry?.content} disabled={busy} /></label>
        {error && <p role="alert" className="wd-error">{error}</p>}
        <footer>{dialog.entry && <button className="wd-control wd-danger-text wj-remove" type="button" disabled={busy} onClick={() => change({ ...dialog, remove: true })}>Delete</button>}
          <button className="wd-control" type="button" onClick={() => change(null)} disabled={busy}>Cancel</button>
          <button className="websy-button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save entry"}</button></footer>
      </form>}
    </WorkspaceDialog>}
  </section>;
}

function Interviews() {
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<PlanList>();
  const [error, setError] = useState("");
  const [plan, setPlan] = useState<InterviewPlan>();
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [initial, setInitial] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const activeSave = useRef(false);
  const dirty = Boolean(plan && JSON.stringify(plan) !== initial);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest<PlanList>(`${interviewPath}?page=${page}`, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setResult(data);
    }).catch((problem: unknown) => {
      if (!controller.signal.aborted) setError(message(problem));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, reload]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function refresh(next = page) { setPage(next); setError(""); setLoading(true); setReload(value => value + 1); }
  function open(next: InterviewPlan) { setConfirmDelete(false); setError(""); setInitial(JSON.stringify(next)); setPlan(next); }
  function close() {
    if (dirty && !window.confirm("Close this plan and discard unsaved changes?")) return;
    setError(""); setPlan(undefined);
  }
  function change(patch: Partial<InterviewData>) {
    setPlan(state => state ? { ...state, data: { ...state.data, ...patch } } : state);
  }
  async function write(remove = false) {
    if (!plan || activeSave.current) return;
    if (!remove && !plan.title.trim()) { setError("Enter a preparation title."); return; }
    activeSave.current = true;
    setSaving(true);
    setError("");
    try {
      await apiRequest(plan.id ? `${interviewPath}/${plan.id}` : interviewPath, remove ? { method: "DELETE" } : {
        method: plan.id ? "PATCH" : "POST", body: JSON.stringify({ title: plan.title, data: plan.data, applicationId: plan.applicationId }),
      });
      setPlan(undefined);
      refresh(!plan.id || (remove && result?.plans.length === 1 && page > 1) ? Math.max(1, remove ? page - 1 : 1) : page);
    } catch (problem) { setError(message(problem)); }
    finally { activeSave.current = false; setSaving(false); }
  }

  return <section aria-label="Interview preparation">
    <div className="wc-heading"><h2>Interview prep</h2><button className="websy-button" type="button" disabled={opening} onClick={() => open(startPlan())}><Plus size={16} /> New plan</button></div>
    {!plan && error && <p role="alert" className="wd-error">{error} <button className="wd-control" type="button" onClick={() => refresh()}>Retry</button></p>}
    {loading ? <p role="status">Loading plans…</p> : result?.plans.length ? <div className="wc-entries">
      {result.plans.map(item => <article key={item.id}>
        <div><h3>{item.title}</h3><p>{result.applications.find(job => job.id === item.applicationId)?.role || "Interview practice"}</p></div>
        <button className="wd-control" type="button" disabled={opening} onClick={() => {
          setOpening(true);
          setError("");
          apiRequest<{ plan: InterviewPlan }>(`${interviewPath}/${item.id}`).then(({ plan }) => open({
            ...plan, data: { ...startPlan().data, ...plan.data },
          })).catch((problem: unknown) => setError(message(problem))).finally(() => setOpening(false));
        }}>Open</button>
      </article>)}</div> : !error && <div className="wd-empty"><Mic size={23} /><h2>No interview plans yet</h2></div>}
    {result && <Pagination page={page} pages={result.pages} go={refresh} />}
    {plan && <WorkspaceDialog title={confirmDelete ? "Delete interview plan" : "Interview plan"} onClose={close} busy={saving} className="wc-interview-dialog">
      {confirmDelete ? <><p>Delete <strong>{plan.title}</strong> and its practice answers?</p>
        {error && <p role="alert" className="wd-error">{error}</p>}
        <footer><button className="wd-control" type="button" disabled={saving} onClick={() => setConfirmDelete(false)}>Cancel</button>
          <button className="wd-destructive" type="button" disabled={saving} onClick={() => void write(true)}>Delete plan</button></footer></>
        : <form className="wc-form" onSubmit={event => { event.preventDefault(); void write(); }}>
          <label className="wd-field">Plan title<input value={plan.title} maxLength={150} required onChange={event => setPlan({ ...plan, title: event.target.value })} /></label>
          <label className="wd-field">Linked application<select value={plan.applicationId ?? ""} onChange={event => setPlan({ ...plan, applicationId: event.target.value || null })}>
            <option value="">None</option>{result?.applications.map(item => <option key={item.id} value={item.id}>{item.role} · {item.company}</option>)}</select></label>
          <label className="wd-field">Preparation notes<textarea value={plan.data.notes} maxLength={12_000} rows={4} onChange={event => change({ notes: event.target.value })} /></label>
          <fieldset className="wc-checklist"><legend>Checklist</legend>
            {interviewChecklist.map(([code, title]) => <label key={code}><input type="checkbox" checked={plan.data.checklist.includes(code)} onChange={event => change({
              checklist: event.target.checked ? [...plan.data.checklist, code] : plan.data.checklist.filter(item => item !== code),
            })} />{title}</label>)}
          </fieldset>
          <PracticeAnswers items={plan.data.answers} update={answers => change({ answers })} />
          {error && <p role="alert" className="wd-error">{error}</p>}
          <footer>{plan.id && <button className="wd-control wd-danger-text wj-remove" type="button" disabled={saving} onClick={() => setConfirmDelete(true)}>Delete</button>}
            <button className="wd-control" type="button" disabled={saving} onClick={close}>Cancel</button>
            <button className="websy-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save plan"}</button></footer>
        </form>}
    </WorkspaceDialog>}
  </section>;
}

const star = [
  ["situation", "Situation", "What was happening and who was involved?"],
  ["task", "Task", "What did you need to accomplish?"],
  ["action", "Action", "What did you personally do and why?"],
  ["result", "Result", "What changed or what did you learn?"],
] as const;

function PracticeAnswers({ items, update }: { items: Answer[]; update: (answers: Answer[]) => void }) {
  const [category, setCategory] = useState<keyof typeof interviewQuestions>("General");
  const [question, setQuestion] = useState("");
  function add() {
    if (!question || items.length >= 20 || items.some(item => item.question === question)) return;
    update([...items, { question, situation: "", task: "", action: "", result: "" }]);
    setQuestion("");
  }
  return <section aria-label="Practice answers" className="wc-answers">
    <h3>Practice with STAR</h3>
    <div className="wc-filters"><label className="wd-field">Question group<select value={category} onChange={event => {
      setCategory(event.target.value as keyof typeof interviewQuestions); setQuestion("");
    }}>{Object.keys(interviewQuestions).map(group => <option key={group}>{group}</option>)}</select></label>
      <label className="wd-field">Question<select value={question} onChange={event => setQuestion(event.target.value)}>
        <option value="">Select a prompt</option>{interviewQuestions[category].map(prompt => <option key={prompt} disabled={items.some(item => item.question === prompt)}>{prompt}</option>)}</select></label>
      <button className="wd-control" type="button" disabled={!question || items.length >= 20} onClick={add}><Plus size={16} /> Add question</button>
    </div>
    {items.map(answer => <details key={answer.question} className="wd-import-group"><summary>{answer.question}</summary>
      <div className="wd-import-fields">{star.map(([key, label, hint]) => <label key={key} className="wd-field">{label}
        <textarea aria-label={label} value={answer[key]} placeholder={hint} maxLength={3000} rows={3} onChange={event => update(items.map(item =>
          item.question === answer.question ? { ...item, [key]: event.target.value } : item))} />
      </label>)}
      <button className="wd-control wd-danger-text" type="button" onClick={() => update(items.filter(item => item.question !== answer.question))}>Remove answer</button></div>
    </details>)}
  </section>;
}
