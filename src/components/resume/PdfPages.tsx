import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import type { PDFDocumentProxy } from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = worker;

export default function PdfPages({ blob, width }: { blob: Blob; width: number }) {
  const [document, setDocument] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [rendered, setRendered] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    let task: ReturnType<typeof getDocument> | undefined;
    blob.arrayBuffer().then(buffer => {
      if (!active) return;
      task = getDocument({ data: new Uint8Array(buffer), enableXfa: false, useWorkerFetch: false });
      return task.promise.then(pdf => { if (active) setDocument(pdf); });
    }).catch(() => { if (active) setError("Unable to read the generated PDF."); });
    return () => { active = false; void task?.destroy().catch(() => {}); };
  }, [blob]);

  useEffect(() => {
    let active = true;
    let task: ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]> | undefined;
    if (document) void document.getPage(page).then(sheet => {
      const target = canvas.current;
      if (!active || !target) return;
      const source = sheet.getViewport({ scale: 1 });
      const effectiveWidth = Math.min(width, 800);
      const pixelRatio = Math.min(devicePixelRatio || 1, 2);
      const shown = effectiveWidth / source.width;
      const viewport = sheet.getViewport({ scale: shown * pixelRatio });
      target.width = Math.max(1, Math.round(viewport.width));
      target.height = Math.max(1, Math.round(viewport.height));
      target.style.width = `${effectiveWidth}px`;
      target.style.height = `${source.height * shown}px`;
      task = sheet.render({ canvas: target, viewport });
      return task.promise.then(() => { if (active) setRendered(page); });
    }).catch(() => { if (active) setError("Unable to render this PDF page."); });
    return () => { active = false; task?.cancel(); };
  }, [document, page, width]);

  function navigate(next: number) {
    setPage(next);
    canvas.current?.closest(".wre-viewport")?.scrollTo({ top: 0 });
  }

  return <section className="wre-pdf-pages" aria-label="Paginated PDF">
    {error ? <p role="alert">{error}</p> : <>
      {rendered !== page && <p role="status">Rendering page…</p>}
      <canvas ref={canvas} aria-label={`Resume page ${page}`} />
      {document && <nav aria-label="PDF page navigation">
        <button className="wd-control" type="button" aria-label="Previous page" disabled={page === 1} onClick={() => navigate(page - 1)}><ChevronLeft size={16} /></button>
        <output aria-live="polite">Page {page} of {document.numPages}</output>
        <button className="wd-control" type="button" aria-label="Next page" disabled={page === document.numPages} onClick={() => navigate(page + 1)}><ChevronRight size={16} /></button>
      </nav>}
    </>}
  </section>;
}
