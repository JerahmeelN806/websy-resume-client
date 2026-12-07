import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronDown, CloudCheck, Download, History, ListChecks, LoaderCircle, Palette, Pencil, Share2 } from "lucide-react";
import { apiRequest } from "../lib/api";
import { resolveTemplate, resumeTemplates } from "../lib/resumeTemplates";
import { emptyData, normaliseData } from "../lib/normaliseResume";
import { resumeTemplateRegistry } from "../components/resume/templateRegistry";
import ResumeExportDialog from "../components/ResumeExportDialog";
import type {
  PersonalInfo,
  Resume,
  ResumeData,
} from "../types/resume";

type SaveState = "saved" | "saving" | "unsaved" | "error";
type Tab = "edit" | "preview";
const colors = ["#14b8a6", "#22c55e", "#f97316"];
const id = () => crypto.randomUUID();
function Section({
  title,
  children,
  open,
  onToggle,
}: {
  title: string;
  children: React.ReactNode;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-stone-800 bg-[#211f1c] transition-colors hover:border-stone-700">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-4 py-4 text-left font-semibold text-white outline-none transition-colors hover:bg-stone-800/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-400 [&>span]:sr-only"
      >
        {title}
        <ChevronDown size={18} strokeWidth={1.75} className={`text-stone-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
        <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      {open && <div className="space-y-3 pb-5">{children}</div>}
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
  const fieldId = `field-${label.replace(/\W+/g, "-").toLowerCase()}`;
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
function Preview({ data }: { data: ResumeData }) {
  const { Render } = resumeTemplateRegistry[data.design.template];
  return <Render data={data} />;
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
  const [exportOpen, setExportOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [data, setData] = useState<ResumeData>(emptyData);
  const [loading, setLoading] = useState(Boolean(resumeId));
  const [loadError, setLoadError] = useState(() =>
    resumeId ? "" : "No resume was selected.",
  );
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [tab, setTab] = useState<Tab>("edit");
  const [open, setOpen] = useState("Personal info");
  const [skill, setSkill] = useState("");
  const savedRef = useRef("");
  const version = useRef(0);
  const activeResume = useRef<string | null>(null);
  const pending = useRef(0);
  const queue = useRef(Promise.resolve());
  const snapshot = useMemo(
    () => resumeSnapshot(title, data),
    [title, data],
  );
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
        setData(next);
        savedRef.current = resumeSnapshot(resume.title, next);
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
  }, [resumeId]);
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
    if (loading || !resumeId || loadError) return;
    const requestVersion = ++version.current;
    if (snapshot === savedRef.current && pending.current === 0) {
      setSaveState("saved");
      return;
    }
    setSaveState("unsaved");
    const timer = window.setTimeout(() => save(resumeId, snapshot, requestVersion), 800);
    return () => window.clearTimeout(timer);
  }, [snapshot, loading, loadError, resumeId, save]);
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
  async function saveForExport() {
    if (!resumeId) throw new Error("Open a saved resume before exporting.");
    await save(resumeId, snapshot, ++version.current);
    if (savedRef.current !== snapshot) throw new Error("Your latest changes could not be saved. Retry to export them.");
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
    const target = index + amount;
    if (index < 0 || target < 0 || target >= items.length) return items;
    const result = [...items];
    [result[index], result[target]] = [result[target], result[index]];
    return result;
  };
  if (loading)
    return (
      <main className="min-h-screen bg-slate-950 p-10 text-slate-300">
        Loading resume…
      </main>
    );
  if (loadError)
    return (
      <main className="min-h-screen bg-slate-950 p-10 text-slate-100">
        <Link to="/dashboard" className="text-teal-300">
          ← My documents
        </Link>
        <h1 className="mt-8 text-2xl font-semibold">
          {loadError.includes("not found")
            ? "Resume not found"
            : "Unable to open resume"}
        </h1>
        <p className="mt-2 text-slate-400">
          {loadError.includes("not found")
            ? "This resume does not exist or does not belong to you."
            : loadError}
        </p>
      </main>
    );
  const status =
    saveState === "saving"
      ? "Saving…"
      : saveState === "error"
        ? "Couldn't save, retry"
        : saveState === "unsaved"
          ? "Changes pending…"
          : "Saved";
  return (
    <main className="resume-editor min-h-screen bg-[#151513] text-stone-100">
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-stone-800/90 bg-[#151513]/95 px-4 py-3 backdrop-blur md:px-6"><Link to="/dashboard" aria-label="Back to my documents" className="flex h-10 w-10 items-center justify-center rounded-lg text-teal-300 hover:bg-teal-400/10"><ArrowLeft size={18} /></Link><div className="min-w-0 flex-1"><div className="flex items-center gap-1"><input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Resume title" className="w-full max-w-xs bg-transparent text-lg font-semibold outline-none focus:ring-2 focus:ring-teal-400"/><ChevronDown size={16} className="text-stone-500"/></div><span className="flex items-center gap-1 text-xs text-stone-400">{saveState === "saving" ? <LoaderCircle size={14} className="animate-spin"/> : <CloudCheck size={14}/>} {status}</span>{saveState === "error" && <button type="button" onClick={retry} className="text-xs text-teal-300 underline">Retry save</button>}</div><nav className="hidden items-center rounded-xl border border-stone-800 bg-stone-900/70 p-1 sm:flex"><button className="flex items-center gap-2 rounded-lg bg-teal-400 px-3 py-2 text-sm font-medium text-stone-950"><Pencil size={16}/>Write</button><button className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-stone-300 hover:bg-stone-800"><Palette size={16}/>Design</button><button className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-stone-300 hover:bg-stone-800"><ListChecks size={16}/>Check<span className="rounded-full bg-stone-700 px-1.5 text-xs">0</span></button><button className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-stone-300 hover:bg-stone-800"><Share2 size={16}/>Share</button></nav><button aria-label="Version history" className="rounded-lg p-2 text-stone-400 hover:bg-stone-800"><History size={18}/></button><button type="button" onClick={() => setExportOpen(true)} className="flex items-center gap-2 rounded-lg bg-teal-400 px-4 py-2 font-semibold text-stone-950 hover:bg-teal-300"><Download size={18}/>Download PDF</button></header>
      <header className="hidden">
        <Link
          to="/dashboard"
          aria-label="Back to my documents"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-teal-300 transition hover:bg-teal-400/10 hover:text-teal-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
        >
          ← My documents
        </Link>
        <label className="sr-only" htmlFor="resume-title">
          Resume title
        </label>
        <input
          id="resume-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={150}
          className="min-w-40 flex-1 bg-transparent text-lg font-semibold outline-none focus:ring-2 focus:ring-teal-400"
        />
        <span
          role="status"
          className={
            saveState === "error"
              ? "text-sm text-rose-300"
              : "text-sm text-stone-400"
          }
        >
          {saveState === "error" ? (
            <button type="button" onClick={retry} className="underline">
              {status}
            </button>
          ) : (
            status
          )}
        </span>
        <span className="group relative">
          <button type="button" onClick={() => setExportOpen(true)}
            className="rounded-lg bg-teal-400 px-4 py-2 text-sm font-semibold text-stone-950">
            Download PDF
          </button>
        </span>
      </header>
      <div className="border-b border-stone-800 p-2 md:hidden">
        <button
          onClick={() => setTab("edit")}
          className={`mr-2 rounded px-3 py-1 ${tab === "edit" ? "bg-teal-400 text-black" : ""}`}
        >
          Edit
        </button>
        <button
          onClick={() => setTab("preview")}
          className={`rounded px-3 py-1 ${tab === "preview" ? "bg-teal-400 text-black" : ""}`}
        >
          Preview
        </button>
      </div>
      <div className="mx-auto grid max-w-7xl gap-6 p-4 md:grid-cols-[minmax(0,1fr)_minmax(360px,0.9fr)] md:p-6">
        <div className={tab === "preview" ? "hidden md:block" : ""}>
          <div className="rounded-xl border border-stone-800 bg-[#1d1c19] px-5">
            {(
              [
                "Personal info",
                "Summary",
                "Experience",
                "Education",
                "Skills",
                "Design",
              ] as const
            ).map((section) => (
              <Section
                key={section}
                title={section}
                open={open === section}
                onToggle={() => setOpen(open === section ? "" : section)}
              >
                {section === "Personal info" && (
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
                {section === "Summary" && (
                  <label className="block text-sm text-stone-300">
                    Professional summary
                    <textarea
                      value={data.summary}
                      onChange={(e) =>
                        setData((x) => ({ ...x, summary: e.target.value }))
                      }
                      rows={6}
                      className="mt-1 w-full rounded-lg border border-stone-700 bg-stone-900 p-3 text-white focus:border-teal-400"
                    />
                  </label>
                )}
                {section === "Experience" && (
                  <div className="space-y-5">
                    {data.experience.map((item, index) => (
                      <div
                        key={item.id}
                        className="rounded-lg border border-stone-700 p-3"
                      >
                        <div className="mb-3 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setData((x) => ({
                                ...x,
                                experience: move(x.experience, item.id, -1),
                              }))
                            }
                            disabled={index === 0}
                            aria-label="Move experience up"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setData((x) => ({
                                ...x,
                                experience: move(x.experience, item.id, 1),
                              }))
                            }
                            disabled={index === data.experience.length - 1}
                            aria-label="Move experience down"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setData((x) => ({
                                ...x,
                                experience: x.experience.filter(
                                  (e) => e.id !== item.id,
                                ),
                              }))
                            }
                            className="text-rose-300"
                          >
                            Remove
                          </button>
                        </div>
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
                        <label className="mt-3 block text-sm">
                          Description
                          <textarea
                            value={item.description}
                            onChange={(e) =>
                              setData((x) => ({
                                ...x,
                                experience: x.experience.map((job) =>
                                  job.id === item.id
                                    ? { ...job, description: e.target.value }
                                    : job,
                                ),
                              }))
                            }
                            rows={4}
                            className="mt-1 w-full rounded border border-stone-700 bg-stone-900 p-2"
                          />
                        </label>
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
                {section === "Education" && (
                  <div className="space-y-4">
                    {data.education.map((item, index) => (
                      <div
                        key={item.id}
                        className="rounded-lg border border-stone-700 p-3"
                      >
                        <div className="mb-3 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setData((x) => ({
                                ...x,
                                education: move(x.education, item.id, -1),
                              }))
                            }
                            disabled={index === 0}
                            aria-label="Move education up"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setData((x) => ({
                                ...x,
                                education: move(x.education, item.id, 1),
                              }))
                            }
                            disabled={index === data.education.length - 1}
                            aria-label="Move education down"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setData((x) => ({
                                ...x,
                                education: x.education.filter(
                                  (e) => e.id !== item.id,
                                ),
                              }))
                            }
                            className="text-rose-300"
                          >
                            Remove
                          </button>
                        </div>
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
                {section === "Skills" && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {data.skills.map((value) => (
                        <span
                          key={value}
                          className="rounded-full bg-stone-800 px-3 py-1 text-sm"
                        >
                          {value}
                          <button
                            type="button"
                            aria-label={`Remove ${value}`}
                            onClick={() =>
                              setData((x) => ({
                                ...x,
                                skills: x.skills.filter((s) => s !== value),
                              }))
                            }
                            className="ml-2 text-stone-400 hover:text-white"
                          >
                            ×
                          </button>
                        </span>
                      ))}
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
                {section === "Design" && (
                  <div className="space-y-4">
                    <fieldset>
                      <label htmlFor="resume-template" className="text-sm">Template</label>
                      <select
                        id="resume-template"
                        className="mt-2 w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-2"
                        value={data.design.template}
                        aria-describedby="resume-template-description"
                        onChange={(event) => {
                          const selected = resolveTemplate(event.target.value);
                          if (selected) setData((previous) => ({ ...previous, design: { ...previous.design, template: selected } }));
                        }}
                      >
                        {resumeTemplates.map((value) => <option key={value} value={value}>{resumeTemplateRegistry[value].name}</option>)}
                      </select>
                      <p id="resume-template-description" className="mt-2 text-xs text-stone-400">{resumeTemplateRegistry[data.design.template].description}</p>
                    </fieldset>
                    <fieldset>
                      <legend className="text-sm">Accent color</legend>
                      <div className="mt-2 flex items-center gap-2">
                        {colors.map((value) => (
                          <button
                            type="button"
                            key={value}
                            aria-label={`Use ${value}`}
                            onClick={() =>
                              setData((x) => ({
                                ...x,
                                design: { ...x.design, accentColor: value },
                              }))
                            }
                            className={`h-8 w-8 rounded-full border-2 ${data.design.accentColor === value ? "border-white" : "border-transparent"}`}
                            style={{ backgroundColor: value }}
                          />
                        ))}
                        <label className="text-sm">
                          Custom{" "}
                          <input
                            aria-label="Custom accent color"
                            type="color"
                            value={data.design.accentColor}
                            onChange={(e) =>
                              setData((x) => ({
                                ...x,
                                design: {
                                  ...x.design,
                                  accentColor: e.target.value,
                                },
                              }))
                            }
                            className="ml-2 h-8 w-10 align-middle"
                          />
                        </label>
                      </div>
                    </fieldset>
                    <fieldset>
                      <legend className="text-sm">Typeface</legend>
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={() =>
                            setData((x) => ({
                              ...x,
                              design: { ...x.design, typeface: "sans" },
                            }))
                          }
                          className={`rounded-l px-3 py-2 ${data.design.typeface === "sans" ? "bg-teal-400 text-black" : "bg-stone-800"}`}
                        >
                          Sans
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setData((x) => ({
                              ...x,
                              design: { ...x.design, typeface: "serif" },
                            }))
                          }
                          className={`rounded-r px-3 py-2 ${data.design.typeface === "serif" ? "bg-teal-400 text-black" : "bg-stone-800"}`}
                        >
                          Serif
                        </button>
                      </div>
                    </fieldset>
                  </div>
                )}
              </Section>
            ))}
          </div>
        </div>
        <div className={tab === "edit" ? "hidden md:block" : ""}>
          <div className="resume-editor-preview mx-auto max-w-[560px] shadow-2xl">
            <Preview data={data} />
          </div>
        </div>
      </div>
      {exportOpen && resumeId && <ResumeExportDialog resumeId={resumeId} name={data.personalInfo.fullName.trim() || title} beforeExport={saveForExport} onClose={() => setExportOpen(false)} />}
    </main>
  );
}
