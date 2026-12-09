import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronDown, CloudCheck, Download, FileText, History, ListChecks, LoaderCircle, Palette, Pencil, Redo2, Share2, Undo2 } from "lucide-react";
import { apiRequest, requestDocumentPdf } from "../lib/api";
import { resolveTemplate, resumeTemplates } from "../lib/resumeTemplates";
import { normaliseData } from "../lib/normaliseResume";
import { resumeTemplateRegistry } from "../components/resume/templateRegistry";
import ResumeExportDialog from "../components/ResumeExportDialog";
import EditorCanvas from "../components/resume/EditorCanvas";
import RichTextField from "../components/resume/RichTextField";
import ResumeCheckDialog from "../components/resume/ResumeCheckDialog";
import ResumeShareDialog from "../components/resume/ResumeShareDialog";
import ResumeVersionDialog from "../components/resume/ResumeVersionDialog";
import TailorResumeDialog from "../components/resume/TailorResumeDialog";
import InsertAchievementDialog from "../components/resume/InsertAchievementDialog";
import AssistantDialog from "../components/resume/AssistantDialog";
import AdditionalSectionEditor from "../components/resume/AdditionalSectionEditor";
import { OrderControls } from "../components/resume/EditorOrdering";
import { useEditorOrdering } from "../hooks/useEditorOrdering";
import { useResumeHistory } from "../hooks/useResumeHistory";
import { usePublicTheme } from "../lib/publicTheme";
import { customKey, moveItem, sectionLabels, sectionOrder } from "../lib/resumeSections";
import { insertAchievement } from "../lib/career";
import type {
  PersonalInfo,
  Resume,
  ResumeData,
  ResumeDesign,
  ResumeSectionKey,
} from "../types/resume";
import "./editor.css";

type SaveState = "saved" | "saving" | "unsaved" | "error";
type Tab = "edit" | "design" | "preview";
const colors = ["#14b8a6", "#22c55e", "#f97316"];
const id = () => crypto.randomUUID();
function Section({
  title,
  children,
  open,
  onToggle,
  controls,
  drop,
}: {
  title: string;
  children: ReactNode;
  open: boolean;
  onToggle: () => void;
  controls?: ReactNode;
  drop?: ComponentProps<"section">;
}) {
  const contentId = useId();
  return (
    <section className="wre-section" {...drop}>
      <div className="wre-section-header"><button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={contentId}
        className="wre-section-toggle"
      >
        {title}
        <ChevronDown size={17} strokeWidth={1.75} />
      </button>{controls}</div>
      <div id={contentId} hidden={!open} className={open ? "wre-section-content" : undefined}>{open && children}</div>
    </section>
  );
}
function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  const fieldId = useId();
  return (
    <label htmlFor={fieldId} className="block text-sm text-stone-300">
      {label}
      <input
        id={fieldId}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-2 text-white outline-none focus:border-teal-400"
      />
    </label>
  );
}
function resumeSnapshot(title: string, data: ResumeData) {
  return JSON.stringify({ title, template: data.design.template, data });
}

export default function EditorRoute() {
  const [params] = useSearchParams();
  const resumeId = params.get("id");
  return <Editor key={resumeId} resumeId={resumeId} />;
}

function Editor({ resumeId }: { resumeId: string | null }) {
  usePublicTheme();
  const [exportOpen, setExportOpen] = useState(false);
  const [checkOpen, setCheckOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [tailorJob, setTailorJob] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [title, setTitle] = useState("");
  const { data, setData, loadData, undo, redo, canUndo, canRedo } = useResumeHistory();
  const [loading, setLoading] = useState(Boolean(resumeId));
  const [loadError, setLoadError] = useState(() =>
    resumeId ? "" : "No resume was selected.",
  );
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [lastSaved, setLastSaved] = useState("");
  const [tab, setTab] = useState<Tab>("edit");
  const [online, setOnline] = useState(() => navigator.onLine);
  const [open, setOpen] = useState("personal");
  const [skill, setSkill] = useState("");
  const savedRef = useRef("");
  const version = useRef(0);
  const activeResume = useRef<string | null>(null);
  const pending = useRef(0);
  const nextAutomaticVersion = useRef(0);
  const queue = useRef(Promise.resolve());
  const snapshot = useMemo(
    () => resumeSnapshot(title, data),
    [title, data],
  );
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  useEffect(() => {
    if (!resumeId) return;
    let alive = true;
    activeResume.current = resumeId;
    apiRequest<{ resume: Resume }>(
      `/api/resumes/${encodeURIComponent(resumeId)}`,
    )
      .then(({ resume }) => {
        if (!alive) return;
        const next = normaliseData(resume.data, resume.template);
        setTitle(resume.title);
        loadData(next);
        savedRef.current = resumeSnapshot(resume.title, next);
        setLastSaved(savedRef.current);
        setSaveState("saved");
      })
      .catch((error: unknown) => {
        if (alive)
          setLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load this resume.",
          );
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      activeResume.current = null;
    };
  }, [resumeId, loadData]);
  const save = useCallback((id: string, payload: string, requestVersion: number) => {
    pending.current += 1;
    // A later selection must reach the API after any in-flight PATCH, even
    // if the visitor switched back to the previously saved template.
    queue.current = queue.current.then(async () => {
      try {
        if (activeResume.current !== id || requestVersion !== version.current) return;
        if (payload !== savedRef.current) {
          setSaveState("saving");
          await apiRequest<{ resume: Resume }>(
            `/api/resumes/${encodeURIComponent(id)}`,
            { method: "PATCH", body: payload },
          );
          if (activeResume.current !== id) return;
          savedRef.current = payload;
          setLastSaved(payload);
          if (Date.now() >= nextAutomaticVersion.current) {
            nextAutomaticVersion.current = Date.now() + 10 * 60 * 1000;
            void apiRequest(`/api/resumes/${encodeURIComponent(id)}/versions`, {
              method: "POST", body: JSON.stringify({ kind: "automatic" }),
            }).catch(() => { nextAutomaticVersion.current = Date.now() + 60_000; });
          }
        }
        if (requestVersion === version.current) setSaveState("saved");
      } catch {
        if (activeResume.current === id && requestVersion === version.current) setSaveState("error");
      } finally {
        pending.current -= 1;
      }
    });
    return queue.current;
  }, []);
  useEffect(() => {
    if (loading || !resumeId || loadError || !online) return;
    const requestVersion = ++version.current;
    if (snapshot === savedRef.current && pending.current === 0) {
      setSaveState("saved");
      return;
    }
    setSaveState("unsaved");
    const timer = window.setTimeout(() => save(resumeId, snapshot, requestVersion), 800);
    return () => window.clearTimeout(timer);
  }, [snapshot, loading, loadError, resumeId, save, online]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!loading && !loadError && (snapshot !== savedRef.current || pending.current > 0)) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [snapshot, loading, loadError]);
  const retry = () => {
    if (resumeId) save(resumeId, snapshot, ++version.current);
  };
  async function saveLatest() {
    if (!resumeId) throw new Error("Open a saved resume first.");
    await save(resumeId, snapshot, ++version.current);
    if (savedRef.current !== snapshot) throw new Error("Your latest changes could not be saved. Retry after saving them.");
  }
  function restore(resume: Resume) {
    const next = normaliseData(resume.data, resume.template);
    version.current += 1;
    savedRef.current = resumeSnapshot(resume.title, next);
    setLastSaved(savedRef.current);
    setTitle(resume.title);
    loadData(next);
    setSaveState("saved");
    setHistoryOpen(false);
  }
  const personal = (key: keyof PersonalInfo, value: string) =>
    setData((current) => ({
      ...current,
      personalInfo: { ...current.personalInfo, [key]: value },
    }));
  const addSkill = () => {
    const next = skill.trim();
    if (next && !data.skills.includes(next))
      setData((current) => ({ ...current, skills: [...current.skills, next] }));
    setSkill("");
  };
  const move = <T extends { id: string }>(
    items: T[],
    itemId: string,
    amount: number,
  ) => {
    const index = items.findIndex((x) => x.id === itemId);
    return moveItem(items, index, index + amount);
  };
  const order = sectionOrder(data);
  const sideSections: ResumeSectionKey[] = data.design.sidebarSections ?? ["skills"];
  const reorderSections = (from: number, to: number) =>
    setData(previous => ({ ...previous, sectionOrder: moveItem(sectionOrder(previous), from, to) }));
  const ordering = useEditorOrdering((from, to) => reorderSections(order.indexOf(from as ResumeSectionKey), order.indexOf(to as ResumeSectionKey)));
  const reorderEntries = (key: "experience" | "education", from: string, to: string) => setData(previous => {
    if (key === "experience") {
      const items = previous.experience;
      return { ...previous, experience: moveItem(items, items.findIndex(item => item.id === from), items.findIndex(item => item.id === to)) };
    }
    const items = previous.education;
    return { ...previous, education: moveItem(items, items.findIndex(item => item.id === from), items.findIndex(item => item.id === to)) };
  });
  const experienceOrdering = useEditorOrdering((from, to) => reorderEntries("experience", from, to));
  const educationOrdering = useEditorOrdering((from, to) => reorderEntries("education", from, to));
  const moveSkill = (from: number, to: number) => setData(previous => ({ ...previous, skills: moveItem(previous.skills, from, to) }));
  const skillOrdering = useEditorOrdering((from, to) => moveSkill(Number(from), Number(to)));
  const changeDesign = (patch: Partial<ResumeDesign>) => setData(previous => ({ ...previous, design: { ...previous.design, ...patch } }));
  if (loading)
    return (
      <main className="websy-public wre-message">
        <p role="status">Loading resume…</p>
      </main>
    );
  if (loadError)
    return (
      <main className="websy-public wre-message">
        <Link to="/dashboard" className="wre-link">
          ← My documents
        </Link>
        <h1 className="mt-8 text-2xl font-semibold">
          {loadError.includes("not found")
            ? "Resume not found"
            : "Unable to open resume"}
        </h1>
        <p className="mt-2">
          {loadError.includes("not found")
            ? "This resume does not exist or does not belong to you."
            : loadError}
        </p>
      </main>
    );
  const status = !online
    ? "Offline"
    : saveState === "saving"
      ? "Saving…"
      : saveState === "error"
        ? "Couldn't save"
        : saveState === "unsaved" || snapshot !== lastSaved
          ? "Changes pending…"
          : "Saved";
  return (
    <main className="websy-public resume-editor wre-editor" data-view={tab} onKeyDown={event => {
      const target = event.target as HTMLElement;
      if (!(event.metaKey || event.ctrlKey) || event.altKey || target.closest("input, textarea, [contenteditable]")) return;
      if (event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      }
    }}>
      <header className="wre-header">
        <Link to="/dashboard" aria-label="Back to my documents" className="wre-icon" onClick={event => {
          if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
          if (snapshot === savedRef.current && pending.current === 0) return;
          if (!window.confirm("Leave this resume with unsaved changes?")) event.preventDefault();
        }}><ArrowLeft size={19} /></Link>
        <div className="wre-title">
          <input value={title} onChange={event => setTitle(event.target.value)} aria-label="Resume title" maxLength={150} />
          <div className="wre-save"><span role="status">
            {online && (saveState === "saving" ? <LoaderCircle size={13} className="wre-spinner" /> : status === "Saved" && <CloudCheck size={14} />)}
            {status}
          </span>{online && saveState === "error" && <button type="button" onClick={retry} className="wre-link">Retry save</button>}</div>
        </div>
        <div className="wre-header-tools">
          <div className="wre-history" role="group" aria-label="Edit history">
            <button type="button" className="wre-icon" aria-label="Undo" title="Undo" onClick={undo} disabled={!canUndo}><Undo2 size={17} /></button>
            <button type="button" className="wre-icon" aria-label="Redo" title="Redo" onClick={redo} disabled={!canRedo}><Redo2 size={17} /></button>
          </div>
          <button type="button" className="wre-icon" aria-label="Check resume" title="Check resume" onClick={() => setCheckOpen(true)}><ListChecks size={18} /></button>
          <button type="button" className="wre-icon" aria-label="Share resume" title="Share resume" onClick={() => setShareOpen(true)}><Share2 size={18} /></button>
          <button type="button" className="wre-icon" aria-label="Version history" title="Version history" onClick={() => setHistoryOpen(true)}><History size={18} /></button>
        </div>
        <button type="button" onClick={() => setExportOpen(true)} className="websy-button wre-export" aria-label="Download PDF"><Download size={17} /><span>Download PDF</span></button>
      </header>
      <div className="wre-body">
        <aside className="wre-write wre-panel" aria-label="Resume content">
          <h1>Write</h1>
          <button type="button" className="wd-control wre-library-button" onClick={() => setLibraryOpen(true)}>Insert from career library</button>
          <button type="button" className="wd-control wre-library-button" onClick={() => setAssistantOpen(true)}>Writing assistant</button>
          <div className="wre-sections">
            {(["personal", ...order] as const).map((key, position) => {
              const index = position - 1;
              const custom = data.customSections?.find(item => customKey(item.id) === key);
              const section = key === "personal" ? "Personal info" : custom?.title.trim() || sectionLabels[key as keyof typeof sectionLabels] || "Custom section";
              const hidden = key !== "personal" && data.hiddenSections?.includes(key);
              return (
              <Section
                key={key}
                title={section}
                open={open === key}
                onToggle={() => setOpen(open === key ? "" : key)}
                drop={key === "personal" ? undefined : ordering.target(key)}
                controls={key === "personal" ? undefined : <OrderControls label={`${section} section`} index={index} total={order.length}
                  move={delta => reorderSections(index, index + delta)} drag={ordering.handle(key)} hidden={hidden}
                  toggle={() => setData(previous => ({
                    ...previous,
                    hiddenSections: hidden ? previous.hiddenSections?.filter(item => item !== key) : [...previous.hiddenSections ?? [], key],
                  }))} />}
              >
                {key === "personal" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field
                      label="Full name"
                      value={data.personalInfo.fullName}
                      onChange={(v) => personal("fullName", v)}
                    />
                    <Field
                      label="Job title"
                      value={data.personalInfo.jobTitle}
                      onChange={(v) => personal("jobTitle", v)}
                    />
                    <Field
                      label="Email"
                      type="email"
                      value={data.personalInfo.email}
                      onChange={(v) => personal("email", v)}
                    />
                    <Field
                      label="Phone"
                      value={data.personalInfo.phone}
                      onChange={(v) => personal("phone", v)}
                    />
                    <Field
                      label="Location"
                      value={data.personalInfo.location}
                      onChange={(v) => personal("location", v)}
                    />
                    <Field
                      label="Website or LinkedIn"
                      value={data.personalInfo.website}
                      onChange={(v) => personal("website", v)}
                    />
                  </div>
                )}
                {key === "summary" && (
                  <RichTextField label="Professional summary" value={data.summary}
                    onChange={summary => setData(x => ({ ...x, summary }))} rows={6} />
                )}
                {key === "experience" && (
                  <div className="space-y-5">
                    {data.experience.map((item, index) => (
                      <div
                        key={item.id}
                        className="rounded-lg border border-stone-700 p-3"
                        {...experienceOrdering.target(item.id)}
                      >
                        <OrderControls label={`experience entry ${index + 1}`} index={index} total={data.experience.length}
                          move={delta => setData(x => ({ ...x, experience: move(x.experience, item.id, delta) }))}
                          hidden={item.hidden} drag={experienceOrdering.handle(item.id)}
                          toggle={() => setData(x => ({ ...x, experience: x.experience.map(entry => entry.id === item.id ? { ...entry, hidden: !entry.hidden } : entry) }))}
                          remove={() => setData(x => ({ ...x, experience: x.experience.filter(entry => entry.id !== item.id) }))} />
                        <div className="grid gap-3 sm:grid-cols-2">
                          {(
                            ["company", "role", "startDate", "endDate"] as const
                          ).map((key) => (
                            <Field
                              key={key}
                              label={
                                key === "startDate"
                                  ? "Start date"
                                  : key === "endDate"
                                    ? "End date"
                                    : key[0].toUpperCase() + key.slice(1)
                              }
                              value={item[key]}
                              onChange={(v) =>
                                setData((x) => ({
                                  ...x,
                                  experience: x.experience.map((e) =>
                                    e.id === item.id ? { ...e, [key]: v } : e,
                                  ),
                                }))
                              }
                            />
                          ))}
                        </div>
                        <label className="mt-3 flex gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={item.current}
                            onChange={(e) =>
                              setData((x) => ({
                                ...x,
                                experience: x.experience.map((job) =>
                                  job.id === item.id
                                    ? {
                                        ...job,
                                        current: e.target.checked,
                                        endDate: e.target.checked
                                          ? ""
                                          : job.endDate,
                                      }
                                    : job,
                                ),
                              }))
                            }
                          />
                          Current role
                        </label>
                        <RichTextField label="Description" value={item.description} onChange={description =>
                          setData(x => ({ ...x, experience: x.experience.map(job => job.id === item.id ? { ...job, description } : job) }))} />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setData((x) => ({
                          ...x,
                          experience: [
                            ...x.experience,
                            {
                              id: id(),
                              company: "",
                              role: "",
                              startDate: "",
                              endDate: "",
                              current: false,
                              description: "",
                            },
                          ],
                        }))
                      }
                      className="text-teal-300"
                    >
                      + Add experience
                    </button>
                  </div>
                )}
                {key === "education" && (
                  <div className="space-y-4">
                    {data.education.map((item, index) => (
                      <div
                        key={item.id}
                        className="rounded-lg border border-stone-700 p-3"
                        {...educationOrdering.target(item.id)}
                      >
                        <OrderControls label={`education entry ${index + 1}`} index={index} total={data.education.length}
                          move={delta => setData(x => ({ ...x, education: move(x.education, item.id, delta) }))}
                          hidden={item.hidden} drag={educationOrdering.handle(item.id)}
                          toggle={() => setData(x => ({ ...x, education: x.education.map(entry => entry.id === item.id ? { ...entry, hidden: !entry.hidden } : entry) }))}
                          remove={() => setData(x => ({ ...x, education: x.education.filter(entry => entry.id !== item.id) }))} />
                        <div className="grid gap-3 sm:grid-cols-2">
                          {(
                            [
                              "school",
                              "degree",
                              "startDate",
                              "endDate",
                            ] as const
                          ).map((key) => (
                            <Field
                              key={key}
                              label={
                                key === "school"
                                  ? "School"
                                  : key === "startDate"
                                    ? "Start date"
                                    : key === "endDate"
                                      ? "End date"
                                      : "Degree"
                              }
                              value={item[key]}
                              onChange={(v) =>
                                setData((x) => ({
                                  ...x,
                                  education: x.education.map((e) =>
                                    e.id === item.id ? { ...e, [key]: v } : e,
                                  ),
                                }))
                              }
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setData((x) => ({
                          ...x,
                          education: [
                            ...x.education,
                            {
                              id: id(),
                              school: "",
                              degree: "",
                              startDate: "",
                              endDate: "",
                            },
                          ],
                        }))
                      }
                      className="text-teal-300"
                    >
                      + Add education
                    </button>
                  </div>
                )}
                {key === "skills" && (
                  <>
                    <div className="wre-entry-list">
                      {data.skills.map((value, index) => {
                        const label = `skill ${index + 1}`;
                        const hidden = data.hiddenSkills?.includes(value);
                        return <div className="wre-entry" key={index} {...skillOrdering.target(String(index))}>
                          <OrderControls label={label} total={data.skills.length} index={index} hidden={hidden} drag={skillOrdering.handle(String(index))}
                            move={delta => moveSkill(index, index + delta)} toggle={() => setData(previous => ({ ...previous,
                              hiddenSkills: hidden ? previous.hiddenSkills?.filter(item => item !== value) : [...previous.hiddenSkills ?? [], value],
                            }))} remove={() => setData(previous => ({ ...previous, skills: previous.skills.filter((_, item) => item !== index),
                              hiddenSkills: previous.hiddenSkills?.filter(item => item !== value),
                            }))} />
                          <input value={value} aria-label={`Edit ${label}`} onChange={event => {
                            const text = event.target.value;
                            setData(previous => ({ ...previous, skills: previous.skills.map((item, position) => position === index ? text : item),
                              hiddenSkills: previous.hiddenSkills?.map(item => item === value ? text : item),
                            }));
                          }} />
                        </div>;
                      })}
                    </div>
                    <label className="sr-only" htmlFor="new-skill">
                      Add a skill
                    </label>
                    <input
                      id="new-skill"
                      value={skill}
                      onChange={(e) => setSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addSkill();
                        }
                      }}
                      placeholder="Type a skill and press Enter"
                      className="w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-2"
                    />
                  </>
                )}
                {key !== "personal" && key in sectionLabels && !["summary", "experience", "education", "skills"].includes(key) && (() => {
                  const kind = key as keyof NonNullable<ResumeData["extraSections"]>;
                  return <AdditionalSectionEditor items={data.extraSections?.[kind] ?? []} onChange={items =>
                    setData(previous => ({ ...previous, extraSections: { ...previous.extraSections, [kind]: items } }))} />;
                })()}
                {custom && <>
                  <Field label="Section heading" value={custom.title} onChange={title => setData(previous => ({
                    ...previous, customSections: previous.customSections?.map(item => item.id === custom.id ? { ...item, title } : item),
                  }))} />
                  <AdditionalSectionEditor items={custom.items} onChange={items => setData(previous => ({
                    ...previous, customSections: previous.customSections?.map(item => item.id === custom.id ? { ...item, items } : item),
                  }))} />
                  <button type="button" className="wre-remove" onClick={() => setData(previous => ({
                    ...previous, customSections: previous.customSections?.filter(item => item.id !== custom.id),
                    sectionOrder: previous.sectionOrder?.filter(item => item !== key),
                    hiddenSections: previous.hiddenSections?.filter(item => item !== key),
                  }))}>Remove custom section</button>
                </>}
              </Section>
            ); })}
            <button type="button" className="wre-add" onClick={() => {
              const id = crypto.randomUUID();
              setData(previous => ({ ...previous, customSections: [...previous.customSections ?? [], { id, title: "", items: [] }] }));
              setOpen(customKey(id));
            }}>+ Add custom section</button>
          </div>
        </aside>
        <EditorCanvas data={data} generatePdf={async signal => {
          if (!resumeId) throw new Error("Open a saved resume first.");
          await saveLatest();
          return requestDocumentPdf("resumes", resumeId, data.design.paperSize ?? "A4", title || "Resume", AbortSignal.any([signal, AbortSignal.timeout(32_000)]));
        }} />
        <aside className="wre-design wre-panel" aria-label="Resume design">
          <h2>Design</h2>
          <div className="wre-design-options">
            <label className="wre-field">Template
              <select value={data.design.template} onChange={event => {
                const template = resolveTemplate(event.target.value);
                if (template) changeDesign({ template });
              }}>{resumeTemplates.map(value => <option key={value} value={value}>{resumeTemplateRegistry[value].name}</option>)}</select>
            </label>
            <p className="wre-template-description">{resumeTemplateRegistry[data.design.template].description}</p>
            <details className="wre-section">
              <summary className="wre-section-toggle">Browse template previews</summary>
              <div className="wre-template-picker">
                {resumeTemplates.map(template => <button type="button" key={template} aria-pressed={data.design.template === template} onClick={() => changeDesign({ template })}>
                  <img src={`/template-previews/${template.toLowerCase()}.webp`} alt="" loading="lazy" width={100} height={142} />
                  {template}
                </button>)}
              </div>
            </details>
            <fieldset>
              <legend>Accent colour</legend>
              <div className="wre-colors">
                {colors.map(value => <button key={value} type="button" aria-label={`Use ${value}`}
                  aria-pressed={data.design.accentColor === value} style={{ backgroundColor: value }}
                  onClick={() => changeDesign({ accentColor: value })} />)}
                <label>Custom <input aria-label="Custom accent colour" type="color" value={data.design.accentColor}
                  onChange={event => changeDesign({ accentColor: event.target.value })} /></label>
              </div>
            </fieldset>
            <fieldset>
              <legend>Typeface</legend>
              <div className="wre-segmented">
                {(["sans", "serif"] as const).map(typeface => <button key={typeface} type="button"
                  aria-pressed={data.design.typeface === typeface} onClick={() => changeDesign({ typeface })}>
                  {typeface === "sans" ? "Sans serif" : "Serif"}
                </button>)}
              </div>
            </fieldset>
            <label className="wre-field">Paper size
              <select value={data.design.paperSize ?? "A4"} onChange={event => changeDesign({ paperSize: event.target.value === "Letter" ? "Letter" : "A4" })}>
                <option value="A4">A4</option><option value="Letter">US Letter</option>
              </select>
            </label>
            <label className="wre-field">Columns
              <select value={data.design.columns ?? "template"} onChange={event => {
                const value = event.target.value;
                changeDesign({ columns: value === "single" || value === "left" || value === "right" ? value : undefined });
              }}>
                <option value="template">Template default</option><option value="single">One column</option>
                <option value="left">Sidebar on the left</option><option value="right">Sidebar on the right</option>
              </select>
            </label>
            {data.design.columns !== "single" && <details className="wre-section">
              <summary className="wre-section-toggle">Sidebar sections</summary>
              <div className="wre-section-content">
                {order.map(key => <label className="wre-tailor-toggle" key={key}><input type="checkbox" checked={sideSections.includes(key)} onChange={event => {
                  changeDesign({ sidebarSections: event.target.checked ? [...sideSections, key] : sideSections.filter(item => item !== key) });
                }} /> {sectionLabels[key as keyof typeof sectionLabels] || data.customSections?.find(section => customKey(section.id) === key)?.title || "Custom section"}</label>)}
                {data.design.sidebarSections && <button type="button" className="wre-link" onClick={() => changeDesign({ sidebarSections: undefined })}>Reset sidebar sections</button>}
              </div>
            </details>}
            {([
              ["fontSize", "Font size (pt)", 10.5, 8, 16, .5],
              ["lineSpacing", "Line spacing", 1.44, 1, 2, .01],
              ["pageMargin", "Page margin (mm)", 12, 8, 28, 1],
              ["sectionSpacing", "Section spacing (em)", 1.25, .5, 3, .05],
            ] as const).map(([key, label, fallback, min, max, step]) => <div key={key} className="wre-slider">
              <span>{label} <output>{data.design[key] ?? fallback}</output></span>
              <input type="range" aria-label={label} min={min} max={max} step={step} value={data.design[key] ?? fallback} onChange={event => changeDesign({ [key]: event.target.valueAsNumber })} />
              {data.design[key] !== undefined && <button type="button" className="wre-link" aria-label={`Reset ${label.toLowerCase()}`} onClick={() => changeDesign({ [key]: undefined })}>Reset</button>}
            </div>)}
          </div>
        </aside>
      </div>
      <nav className="wre-tabs" aria-label="Editor views">
        <button type="button" aria-pressed={tab === "edit"} onClick={() => setTab("edit")}><Pencil size={19} />Write</button>
        <button type="button" aria-pressed={tab === "design"} onClick={() => setTab("design")}><Palette size={19} />Design</button>
        <button type="button" aria-pressed={tab === "preview"} onClick={() => setTab("preview")}><FileText size={19} />Page</button>
      </nav>
      {exportOpen && resumeId && <ResumeExportDialog resumeId={resumeId} name={data.personalInfo.fullName.trim() || title} initialPaperSize={data.design.paperSize}
        editable={{ title, data }} beforeExport={saveLatest} onClose={() => setExportOpen(false)} />}
      {checkOpen && <ResumeCheckDialog data={data} close={() => setCheckOpen(false)} tailor={job => { setCheckOpen(false); setTailorJob(job); }} />}
      {tailorJob !== null && <TailorResumeDialog title={title} data={data} description={tailorJob} close={() => setTailorJob(null)} saveSource={saveLatest} />}
      {shareOpen && resumeId && <ResumeShareDialog id={resumeId} close={() => setShareOpen(false)} beforeEnable={saveLatest} />}
      {historyOpen && resumeId && <ResumeVersionDialog id={resumeId} close={() => setHistoryOpen(false)} saveEdits={saveLatest} restore={restore} />}
      {libraryOpen && <InsertAchievementDialog experience={data.experience} close={() => setLibraryOpen(false)} insert={(entry, experienceId) => {
        const next = insertAchievement(data, entry, experienceId);
        if (next === data) return false;
        setData(next);
        return true;
      }} />}
      {assistantOpen && <AssistantDialog task="summary" starter={data.summary} close={() => setAssistantOpen(false)} applyLabel="Apply to summary"
        apply={summary => setData(previous => ({ ...previous, summary }))} />}
    </main>
  );
}
