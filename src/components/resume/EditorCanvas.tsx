import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Maximize, Minus, Plus } from "lucide-react";
import type { ResumeData } from "../../types/resume";
import ResumeDocument from "./ResumeDocument";

const PdfPages = lazy(() => import("./PdfPages"));

export default function EditorCanvas({ data, generatePdf }: { data: ResumeData; generatePdf: (signal: AbortSignal) => Promise<Blob> }) {
  const viewport = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState({ width: 704, height: 860 });
  const [zoom, setZoom] = useState<number | null>(null);
  const [pdf, setPdf] = useState<{ blob: Blob; data: ResumeData; version: number } | null>(null);
  const [mode, setMode] = useState<"live" | "pages">("live");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const width = data.design.paperSize === "Letter" ? 816 : 794;
  const height = data.design.paperSize === "Letter" ? 1056 : 1123;
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width && entry.contentRect.height) {
        setAvailable({ width: entry.contentRect.width, height: entry.contentRect.height });
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => () => request.current?.abort(), []);
  const scale = zoom ?? Math.max(.15, Math.min((available.width - 32) / width, (available.height - 44) / height, 1));
  const step = (delta: number) => setZoom(Math.min(1.6, Math.max(.25, Math.round((scale + delta) * 100) / 100)));

  async function paginate() {
    if (request.current) return;
    setMode("pages");
    if (pdf?.data === data) return;
    setError("");
    setBusy(true);
    const operation = new AbortController();
    request.current = operation;
    try {
      const blob = await generatePdf(operation.signal);
      if (!operation.signal.aborted) setPdf(previous => ({ blob, data, version: (previous?.version ?? 0) + 1 }));
    } catch (problem) {
      if (!operation.signal.aborted) setError(problem instanceof Error ? problem.message : "Unable to generate page previews.");
    } finally {
      request.current = null;
      if (!operation.signal.aborted) setBusy(false);
    }
  }

  return <section className="wre-canvas" aria-label="Live resume preview">
    <div ref={viewport} className="wre-viewport" tabIndex={0} aria-label="Scrollable resume preview">
      {mode === "live" ? <div className="wre-stage" style={{ "--wre-stage-width": `${width * scale + 32}px` } as CSSProperties}>
        <div className="resume-editor-preview wre-paper" data-size={data.design.paperSize ?? "A4"} style={{ width, zoom: scale }}>
          <ResumeDocument data={data} />
        </div>
      </div> : <div className="wre-pdf-container">
        {error && <p role="alert">{error}</p>}
        {busy && <p role="status">Generating page previews…</p>}
        {pdf && !busy && <Suspense fallback={<p role="status">Opening PDF preview…</p>}>
          <PdfPages key={pdf.version} blob={pdf.blob} width={Math.max(150, available.width - 32)} />
        </Suspense>}
      </div>}
    </div>
    <div className="wre-zoom" role="group" aria-label="Preview controls">
      {mode === "live" && <>
        <button className="wre-icon" type="button" aria-label="Zoom out" onClick={() => step(-.1)} disabled={scale <= .25}><Minus size={17} /></button>
        <output aria-label="Zoom level">{Math.round(scale * 100)}%</output>
        <button className="wre-icon" type="button" aria-label="Zoom in" onClick={() => step(.1)} disabled={scale >= 1.6}><Plus size={17} /></button>
        <button className="wre-icon wre-fit" type="button" aria-label="Fit to screen" aria-pressed={zoom === null} onClick={() => setZoom(null)}><Maximize size={15} /></button>
      </>}
      {mode === "pages" && <button type="button" className="wd-control" onClick={() => setMode("live")}>Live preview</button>}
      <button type="button" className="wd-control" disabled={busy || (mode === "pages" && pdf?.data === data)}
        onClick={() => void paginate()}>{mode === "live" ? "PDF pages" : pdf ? "Refresh PDF pages" : "Retry PDF pages"}</button>
    </div>
  </section>;
}
