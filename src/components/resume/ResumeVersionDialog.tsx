import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Clock, RotateCcw } from "lucide-react";
import WorkspaceDialog from "../WorkspaceDialog";
import ResumeDocument from "./ResumeDocument";
import { apiRequest } from "../../lib/api";
import { normaliseData } from "../../lib/normaliseResume";
import type { Resume } from "../../types/resume";

type Version = { id: string; label: string | null; kind: string; title: string; template: string; createdAt: string };
type Preview = Version & { data: unknown };
const displayDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export default function ResumeVersionDialog({ id, close, saveEdits, restore }: {
  id: string; close: () => void; saveEdits: () => Promise<void>; restore: (resume: Resume) => void;
}) {
  const path = `/api/resumes/${encodeURIComponent(id)}/versions`;
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [reload, setReload] = useState(0);
  const pending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest<{ versions: Version[] }>(path, { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setVersions(result.versions);
    }).catch((problem: unknown) => {
      if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : "Unable to load resume history.");
    });
    return () => controller.abort();
  }, [path, reload]);

  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try { await action(); }
    catch (problem) { setError(problem instanceof Error ? problem.message : "Unable to update resume history."); }
    finally { pending.current = false; setBusy(false); }
  }

  function checkpoint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) { setError("Enter a checkpoint name."); return; }
    void run(async () => {
      await saveEdits();
      const result = await apiRequest<{ version: Version }>(path, {
        method: "POST", body: JSON.stringify({ kind: "checkpoint", name: name.trim() }),
      });
      setVersions(previous => [result.version, ...previous ?? []].slice(0, 40));
      setName("");
      setNotice("Checkpoint saved.");
    });
  }

  return <WorkspaceDialog title="Version history" onClose={close} busy={busy} className="wre-versions">
    {!versions && !error && <p role="status">Loading versions…</p>}
    {error && <p role="alert" className="wd-error">{error}</p>}
    {!versions && error && <button className="wd-control" type="button" onClick={() => { setError(""); setReload(value => value + 1); }}>Retry</button>}
    {versions && <div className="wre-version-grid" aria-busy={busy}>
      <div>
        <form className="wre-checkpoint-form" onSubmit={checkpoint}>
          <label className="wd-field">Checkpoint name<input value={name} required maxLength={80} onChange={event => setName(event.target.value)} disabled={busy} /></label>
          <button type="submit" className="websy-button" disabled={busy}>Save checkpoint</button>
        </form>
        <p className="wre-version-help">Keeps up to 40 saved versions, including up to 15 automatic snapshots.</p>
        {!versions.length && <p>No versions yet.</p>}
        <ul className="wre-version-list">
          {versions.map(version => <li key={version.id}>
            <button type="button" aria-pressed={preview?.id === version.id} disabled={busy} onClick={() => void run(async () => {
              setConfirm(false);
              const result = await apiRequest<{ version: Preview }>(`${path}/${version.id}`);
              setPreview(result.version);
            })}>
              <Clock size={16} /><span><strong>{version.label || "Automatic snapshot"}</strong><time dateTime={version.createdAt}>{displayDate.format(new Date(version.createdAt))}</time></span>
            </button>
          </li>)}
        </ul>
        <p role="status">{notice}</p>
      </div>
      {preview && <div className="wre-version-preview">
        <h3>{preview.title}</h3>
        <div className="ws-paper"><ResumeDocument data={normaliseData(preview.data, preview.template)} links={false} /></div>
        {confirm ? <>
          <p>Your current resume will be saved as a separate version before this version is restored.</p>
          <div className="wre-version-actions">
            <button type="button" className="wd-control" disabled={busy} onClick={() => setConfirm(false)}>Cancel</button>
            <button type="button" className="websy-button" disabled={busy} onClick={() => void run(async () => {
              await saveEdits();
              const { resume } = await apiRequest<{ resume: Resume }>(`${path}/${preview.id}/restore`, { method: "POST" });
              restore(resume);
            })}>Restore selected version</button>
          </div>
        </> : <button type="button" className="wd-control" disabled={busy} onClick={() => setConfirm(true)}><RotateCcw size={15} /> Restore version</button>}
      </div>}
    </div>}
  </WorkspaceDialog>;
}
