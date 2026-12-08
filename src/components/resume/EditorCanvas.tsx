import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Maximize, Minus, Plus } from "lucide-react";
import type { ResumeData } from "../../types/resume";
import ResumeDocument from "./ResumeDocument";

export default function EditorCanvas({ data }: { data: ResumeData }) {
  const viewport = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(704);
  const [zoom, setZoom] = useState<number | null>(null);
  const width = data.design.paperSize === "Letter" ? 816 : 794;
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) setAvailable(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const scale = zoom ?? Math.min((available - 32) / width, 1);
  const step = (delta: number) => setZoom(Math.min(1.6, Math.max(.25, Math.round((scale + delta) * 100) / 100)));
  return <section className="wre-canvas" aria-label="Live resume preview">
    <div ref={viewport} className="wre-viewport" tabIndex={0} aria-label="Scrollable resume preview">
      <div className="wre-stage" style={{ "--wre-stage-width": `${width * scale + 32}px` } as CSSProperties}>
        <div className="resume-editor-preview wre-paper" data-size={data.design.paperSize ?? "A4"} style={{ width, zoom: scale }}>
          <ResumeDocument data={data} />
        </div>
      </div>
    </div>
    <div className="wre-zoom" role="group" aria-label="Preview zoom">
      <button className="wre-icon" type="button" aria-label="Zoom out" onClick={() => step(-.1)} disabled={scale <= .25}><Minus size={17} /></button>
      <output aria-label="Zoom level">{Math.round(scale * 100)}%</output>
      <button className="wre-icon" type="button" aria-label="Zoom in" onClick={() => step(.1)} disabled={scale >= 1.6}><Plus size={17} /></button>
      <button className="wre-icon wre-fit" type="button" aria-label="Fit to screen" aria-pressed={zoom === null} onClick={() => setZoom(null)}><Maximize size={15} /></button>
    </div>
  </section>;
}
