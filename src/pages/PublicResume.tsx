import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import PublicBrand from "../components/PublicBrand";
import ResumeDocument from "../components/resume/ResumeDocument";
import { requestPublicResume } from "../lib/api";
import { normaliseData } from "../lib/normaliseResume";
import { usePublicTheme } from "../lib/publicTheme";
import type { ResumeData } from "../types/resume";
import "../components/resume/resumeSharing.css";

export default function PublicResume() {
  const { slug = "" } = useParams();
  return <SharedPage key={slug} slug={slug} />;
}

function SharedPage({ slug }: { slug: string }) {
  usePublicTheme();
  const [data, setData] = useState<ResumeData | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow, noarchive";
    document.head.append(meta);
    const controller = new AbortController();
    requestPublicResume(slug, controller.signal).then(resume => {
      if (!controller.signal.aborted) setData(normaliseData(resume.data, resume.template));
    }).catch((problem: unknown) => {
      if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : "Unable to load this resume.");
    });
    return () => { controller.abort(); meta.remove(); };
  }, [slug]);

  return <main className="websy-public ws-shared-page">
    <header><PublicBrand /></header>
    {error ? <div className="ws-shared-message"><h1>Resume unavailable</h1><p role="alert">{error}</p></div>
      : data ? <div className="ws-shared-paper">
        {!data.personalInfo.fullName.trim() && <h1 className="sr-only">Shared resume</h1>}
        <ResumeDocument data={data} placeholderName="" />
      </div>
        : <p role="status" className="ws-shared-message">Loading shared resume…</p>}
  </main>;
}
