import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ImportingModal from "../components/ImportingModal";
import NewDocumentModal from "../components/NewDocumentModal";
import Logo from "../components/Logo";
import ResumeExportDialog from "../components/ResumeExportDialog";
import { useAuth } from "../context/useAuth";
import { apiRequest } from "../lib/api";
import type { Resume, ResumeTemplate } from "../types/resume";
import { readTemplateChoice, clearTemplateChoice } from "../lib/templateChoice";

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showNewDocument, setShowNewDocument] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [menu, setMenu] = useState<string | null>(null);
  const [exportResume, setExportResume] = useState<Resume | null>(null);
  const exportName = exportResume?.data?.personalInfo?.fullName;
  const [templateChoice, setTemplateChoice] = useState(readTemplateChoice);
  const loadResumes = useCallback(async (nextPage = 1, append = false) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(nextPage), limit: "12", search: query,
        sort: sort === "name" ? "name_asc" : sort === "oldest" ? "updated_asc" : "updated_desc",
      });
      const result = await apiRequest<{ resumes: Resume[]; pagination: { page: number; totalPages: number } }>(`/api/resumes?${params}`);
      setResumes((current) => append ? [...current, ...result.resumes] : result.resumes);
      setPage(result.pagination.page);
      setTotalPages(result.pagination.totalPages);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unable to load resumes.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [query, sort]);
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => { if (active) void loadResumes(); }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadResumes]);
  const closeModals = () => {
    setShowNewDocument(false);
    setImportFile(null);
  };
  const createBlankResume = async (template?: ResumeTemplate) => {
    closeModals();
    setCreating(true);
    setError("");
    try {
      const { resume } = await apiRequest<{ resume: Resume }>("/api/resumes", {
        method: "POST",
        body: JSON.stringify({
          title: "Untitled resume",
          template,
          data: {
            personalInfo: {}, experience: [], education: [], skills: [],
            ...(template ? { design: { template } } : {}),
          },
        }),
      });
      if (template) {
        clearTemplateChoice();
        setTemplateChoice(null);
      }
      navigate(`/editor?id=${encodeURIComponent(resume.id)}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unable to create a resume.");
    } finally {
      setCreating(false);
    }
  };
  const deleteResume = async (resume: Resume) => {
    if (!window.confirm(`Delete "${resume.title}"? This cannot be undone.`))
      return;
    setDeletingId(resume.id);
    setMenu(null);
    try {
      await apiRequest<void>(`/api/resumes/${encodeURIComponent(resume.id)}`, {
        method: "DELETE",
      });
      setResumes((x) => x.filter((y) => y.id !== resume.id));
    } catch (e: unknown) {
      setError(
        e instanceof Error ? e.message : "Unable to delete this resume.",
      );
    } finally {
      setDeletingId(null);
    }
  };
  const renameResume = async (resume: Resume) => {
    const title = window.prompt("Rename resume", resume.title)?.trim();
    if (!title || title === resume.title) return;
    setMenu(null);
    try {
      const { resume: updated } = await apiRequest<{ resume: Resume }>(`/api/resumes/${encodeURIComponent(resume.id)}`, {
        method: "PATCH", body: JSON.stringify({ title }),
      });
      setResumes((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Unable to rename this resume."); }
  };
  const duplicateResume = async (resume: Resume) => {
    setMenu(null);
    try {
      const { resume: copy } = await apiRequest<{ resume: Resume }>(`/api/resumes/${encodeURIComponent(resume.id)}/duplicate`, { method: "POST" });
      setResumes((current) => [copy, ...current]);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Unable to duplicate this resume."); }
  };
  const finishImport = useCallback(async () => {
    if (!importFile) return;
    setCreating(true);
    try {
      const { resume } = await apiRequest<{ resume: Resume }>("/api/resumes", {
        method: "POST",
        body: JSON.stringify({
          title: importFile.name.replace(/\.[^/.]+$/, "") || "Imported resume",
          data: {
            personalInfo: {},
            experience: [],
            education: [],
            skills: [],
            importedFrom: importFile.name,
          },
        }),
      });
      setImportFile(null);
      navigate(`/editor?id=${encodeURIComponent(resume.id)}&imported=1`);
    } catch (e: unknown) {
      setError(
        e instanceof Error ? e.message : "Unable to create imported resume.",
      );
    } finally {
      setCreating(false);
    }
  }, [importFile, navigate]);
  const initial =
    user?.name.trim().charAt(0).toUpperCase() ||
    user?.email.charAt(0).toUpperCase() ||
    "U";
  const Card = ({ resume }: { resume: Resume }) => (
    <article
      className={
        view === "grid"
          ? "relative min-w-0 rounded-xl border border-slate-800 bg-slate-900 p-3"
          : "relative flex min-w-0 items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 p-3"
      }
    >
      <div
        className={
          view === "grid"
            ? "aspect-[1/1.414] rounded-lg bg-white p-3 text-slate-800"
            : "aspect-[1/1.414] w-16 shrink-0 rounded bg-white p-2 text-[6px] text-slate-800"
        }
      >
        <div className="h-1 w-1/2 bg-teal-500" />
        <p className="mt-2 text-[10px] font-bold">{resume.title}</p>
        <p className="mt-4 text-[7px] text-slate-500">Resume preview</p>
      </div>
      <div className={view === "grid" ? "mt-3 min-w-0 pr-9" : "min-w-0 flex-1"}>
        <h2 className="truncate font-medium text-white">{resume.title}</h2>
        <p className="truncate text-xs text-slate-500">
          Resume · Edited {new Date(resume.updatedAt).toLocaleDateString()}
        </p>
      </div>
      <button
        type="button"
        aria-label={`Actions for ${resume.title}`}
        onClick={() => setMenu(menu === resume.id ? null : resume.id)}
        className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-lg text-lg text-slate-300 hover:bg-slate-800"
      >
        …
      </button>
      {menu === resume.id && (
        <div className="absolute right-2 top-12 z-10 w-36 rounded-lg border border-slate-700 bg-slate-950 p-1 shadow-xl">
          <button
            type="button"
            onClick={() =>
              navigate(`/editor?id=${encodeURIComponent(resume.id)}`)
            }
            className="w-full rounded px-3 py-2 text-left text-sm hover:bg-slate-800"
          >
            Open
          </button>
          <button type="button" className="w-full rounded px-3 py-2 text-left text-sm hover:bg-slate-800"
            onClick={() => { setMenu(null); setExportResume(resume); }}>
            Download PDF
          </button>
          <button type="button" onClick={() => void renameResume(resume)} className="w-full rounded px-3 py-2 text-left text-sm hover:bg-slate-800">Rename</button>
          <button type="button" onClick={() => void duplicateResume(resume)} className="w-full rounded px-3 py-2 text-left text-sm hover:bg-slate-800">Duplicate</button>
          <button
            type="button"
            disabled={deletingId === resume.id}
            onClick={() => void deleteResume(resume)}
            className="w-full rounded px-3 py-2 text-left text-sm text-rose-300 hover:bg-slate-800"
          >
            {deletingId === resume.id ? "Deleting…" : "Delete"}
          </button>
        </div>
      )}
    </article>
  );
  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-slate-950 text-slate-100 md:flex-row">
      {exportResume && <ResumeExportDialog resumeId={exportResume.id}
        name={(typeof exportName === "string" && exportName.trim()) || exportResume.title} onClose={() => setExportResume(null)} />}
      <aside className="hidden h-full w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-900 px-4 py-5 md:flex">
        <Logo />
        <button
          type="button"
          onClick={() => setShowNewDocument(true)}
          className="mt-8 min-h-11 rounded-lg bg-teal-400 px-4 font-semibold text-slate-950"
        >
          + New
        </button>
        <a
          className="mt-7 rounded-lg bg-slate-800 px-3 py-3 text-sm"
          href="/dashboard"
        >
          My documents
        </a>
        <div className="mt-auto border-t border-slate-800 pt-4">
          <p className="truncate text-sm">{user?.name}</p>
          <button
            type="button"
            onClick={logout}
            className="mt-3 min-h-11 text-sm text-slate-400"
          >
            Log out
          </button>
        </div>
      </aside>
      <section className="min-w-0 flex-1 overflow-y-auto px-4 pb-28 pt-6 md:p-8 lg:p-12">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-teal-300">Your workspace</p>
            <h1 className="mt-1 text-2xl font-semibold">My documents</h1>
          </div>
          <button
            type="button"
            onClick={() => setShowNewDocument(true)}
            className="min-h-11 rounded-lg border border-slate-700 px-3 text-sm"
          >
            Import resume
          </button>
        </div>
        <div className="mt-5 flex gap-2 overflow-x-auto pb-1 text-sm">
          <button className="shrink-0 rounded-full bg-slate-800 px-3 py-2">
            All documents
          </button>
        </div>
        <input
          aria-label="Search resumes"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search resumes"
          className="mt-4 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 outline-none focus:border-teal-400"
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <select
            aria-label="Sort resumes"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="min-h-11 rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm"
          >
            <option value="recent">Recently edited</option>
            <option value="name">Name</option>
            <option value="oldest">Oldest edited</option>
          </select>
          <div className="flex rounded-lg border border-slate-700">
            <button
              type="button"
              onClick={() => setView("grid")}
              aria-label="Grid view"
              className={`min-h-11 px-3 ${view === "grid" ? "bg-slate-800 text-teal-300" : ""}`}
            >
              ▦
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              aria-label="List view"
              className={`min-h-11 px-3 ${view === "list" ? "bg-slate-800 text-teal-300" : ""}`}
            >
              ☰
            </button>
          </div>
        </div>
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-rose-950/40 p-3 text-sm text-rose-300"
          >
            {error}
          </p>
        )}
        {loading ? (
          <p className="mt-6 text-sm text-slate-400">Loading your resumes…</p>
        ) : (
          <div
            className={`mt-5 gap-3 ${view === "grid" ? "grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4" : "space-y-3"}`}
          >
            <button
              type="button"
              onClick={() => setShowNewDocument(true)}
              className={
                view === "grid"
                  ? "aspect-[1/1.414] rounded-xl border border-dashed border-slate-700 p-3 text-center hover:border-teal-500"
                  : "min-h-16 w-full rounded-xl border border-dashed border-slate-700 text-left px-4 hover:border-teal-500"
              }
            >
              <span className="text-xl text-teal-300">+</span>
              <span className="ml-2 text-sm">
                {creating ? "Creating…" : "New Resume"}
              </span>
            </button>
            {resumes.map((resume) => (
              <Card key={resume.id} resume={resume} />
            ))}
          </div>
        )}
        {!loading && page < totalPages && <button type="button" disabled={loadingMore} onClick={() => void loadResumes(page + 1, true)} className="mx-auto mt-6 block min-h-11 rounded-lg border border-slate-700 px-5 text-sm hover:border-teal-500 disabled:opacity-60">{loadingMore ? "Loading…" : "Load more resumes"}</button>}
      </section>
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-800 bg-slate-900 px-4 pb-[env(safe-area-inset-bottom)] md:hidden">
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="min-h-12 flex-1 text-sm text-teal-300"
        >
          ▤<span className="block text-xs">Documents</span>
        </button>
        <button
          type="button"
          onClick={() => setShowNewDocument(true)}
          className="-mt-5 flex h-14 flex-1 items-center justify-center self-center rounded-full bg-teal-400 text-sm font-bold text-slate-950 shadow-lg"
        >
          + New
        </button>
        <button
          type="button"
          onClick={() => setAccountOpen(true)}
          className="min-h-12 flex-1 text-sm"
        >
          ◉<span className="block text-xs">Account</span>
        </button>
      </nav>
      {accountOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={() => setAccountOpen(false)}
        >
          <section
            className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-slate-900 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-400 font-bold text-slate-950">
                {initial}
              </span>
              <span className="min-w-0 truncate">
                {user?.name || user?.email}
              </span>
            </div>
            <button
              type="button"
              onClick={logout}
              className="mt-5 min-h-11 w-full rounded-lg border border-slate-700 text-left px-4"
            >
              Log out
            </button>
          </section>
        </div>
      )}
      {templateChoice && (
        <aside aria-label="Selected resume template" className="fixed bottom-4 right-4 z-30 flex max-w-[calc(100%-2rem)] flex-wrap items-center gap-3 rounded-xl border border-stone-700 bg-stone-900 p-4 text-white shadow-xl">
          <button type="button" disabled={creating} onClick={() => void createBlankResume(templateChoice)} className="rounded-lg bg-teal-300 px-4 py-2 font-semibold text-stone-950 disabled:opacity-50">
            {creating ? "Creating…" : `Create with ${templateChoice}`}
          </button>
          <button type="button" disabled={creating} onClick={() => { clearTemplateChoice(); setTemplateChoice(null); }} className="px-2 py-2 text-sm text-stone-300">Dismiss</button>
        </aside>
      )}
      {showNewDocument && (
        <NewDocumentModal
          onClose={closeModals}
          onFileSelected={(file) => {
            setShowNewDocument(false);
            setImportFile(file);
          }}
          onStartBlank={() => void createBlankResume()}
        />
      )}
      {importFile && (
        <ImportingModal
          file={importFile}
          onClose={closeModals}
          onComplete={() => void finishImport()}
          openingEditor={creating}
        />
      )}
    </main>
  );
}
