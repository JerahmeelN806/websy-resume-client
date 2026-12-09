import { useEffect, useRef, useState } from "react";
import { Copy, ExternalLink, Link2, Lock, RotateCw } from "lucide-react";
import { apiRequest } from "../../lib/api";
import WorkspaceDialog from "../WorkspaceDialog";
import "./resumeSharing.css";

const contact = [
  ["fullName", "Full name"], ["jobTitle", "Job title"], ["email", "Email"], ["phone", "Phone"],
  ["location", "Location"], ["website", "Website"],
] as const;
type ContactField = typeof contact[number][0];
type Share = { slug: string; contactFields: ContactField[] };

export default function ResumeShareDialog({ id, close, beforeEnable }: {
  id: string; close: () => void; beforeEnable?: () => Promise<void>;
}) {
  const path = `/api/resumes/${encodeURIComponent(id)}/sharing`;
  const [share, setShare] = useState<Share | null>(null);
  const [fields, setFields] = useState<ContactField[]>([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [confirm, setConfirm] = useState<"rotate" | "revoke" | null>(null);
  const inFlight = useRef(false);
  const linkInput = useRef<HTMLInputElement>(null);
  const link = share ? new URL(`/shared/${share.slug}`, location.origin).href : "";
  const changed = share && (share.contactFields.length !== fields.length || fields.some(field => !share.contactFields.includes(field)));

  useEffect(() => {
    const controller = new AbortController();
    apiRequest<{ share: Share | null }>(path, { signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return;
      setShare(result.share);
      setFields(result.share?.contactFields ?? []);
      setReady(true);
    }).catch((problem: unknown) => {
      if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : "Unable to load sharing settings.");
    });
    return () => controller.abort();
  }, [path, reload]);

  async function save(action: "enable" | "update" | "rotate" | "revoke") {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setStatus("");
    setError("");
    try {
      if (action === "revoke") {
        await apiRequest(path, { method: "DELETE" });
        setShare(null);
        setFields([]);
        setStatus("Link revoked.");
      } else {
        if (action === "enable") await beforeEnable?.();
        const result = await apiRequest<{ share: Share }>(path, {
          method: "PUT",
          body: JSON.stringify({ contactFields: fields, regenerate: action === "rotate" }),
        });
        setShare(result.share);
        setFields(result.share.contactFields);
        setStatus(action === "rotate" ? "New link created. The previous link is revoked." : action === "enable" ? "Link enabled." : "Contact visibility saved.");
      }
      setConfirm(null);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Unable to save sharing settings.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function copy() {
    setStatus("");
    try {
      await navigator.clipboard.writeText(link);
      setStatus("Link copied.");
    } catch {
      linkInput.current?.select();
      setStatus("Link selected. Copy it using your device’s copy command.");
    }
  }

  return <WorkspaceDialog title="Share resume" onClose={close} busy={busy} className="ws-share-dialog">
    {!ready && !error && <p role="status">Loading sharing settings…</p>}
    {error && <p className="wd-error" role="alert">{error}</p>}
    {!ready && error && <button className="wd-control" type="button" onClick={() => { setError(""); setReload(value => value + 1); }}>Retry</button>}
    {ready && <div className="ws-share-options" aria-busy={busy}>
      <p className="ws-share-state">{share ? <Link2 size={17} /> : <Lock size={17} />}{share ? "Anyone with the link can view this resume." : "This resume is private."}</p>
      <p>The link shows visible resume sections and the contact fields you select below. Review where contact details appear in your resume before sharing.</p>
      <fieldset disabled={busy} className="ws-share-fields">
        <legend>Contact details to show</legend>
        {contact.map(([key, label]) => <label key={key}>
          <input type="checkbox" checked={fields.includes(key)} onChange={event => setFields(previous =>
            event.target.checked ? [...previous, key] : previous.filter(field => field !== key))} />{label}
        </label>)}
      </fieldset>
      {share && <>
        <label className="wd-field">Public link<input value={link} readOnly ref={linkInput} /></label>
        <div className="ws-share-actions">
          <button className="wd-control" type="button" disabled={busy} onClick={() => void copy()}><Copy size={16} /> Copy link</button>
          <a className="wd-control" href={link} target="_blank" rel="noreferrer noopener"><ExternalLink size={16} /> Preview</a>
          <button className="wd-control" type="button" disabled={busy} onClick={() => setConfirm("rotate")}><RotateCw size={16} /> Regenerate</button>
        </div>
      </>}
      {confirm ? <div className="ws-share-confirm">
        <p>{confirm === "rotate" ? "Regenerating makes the current link stop working." : "Revoking disables public access immediately."}</p>
        <div className="ws-share-actions">
          <button className="wd-control" type="button" disabled={busy} onClick={() => setConfirm(null)}>Cancel</button>
          <button className="wd-destructive" type="button" disabled={busy} onClick={() => void save(confirm)}>{busy ? "Saving…" : confirm === "rotate" ? "Replace link" : "Revoke link"}</button>
        </div>
      </div> : <footer>
        {share && <button className="wd-control wd-danger-text" type="button" disabled={busy} onClick={() => setConfirm("revoke")}>Disable sharing</button>}
        {(!share || changed) && <button className="websy-button" type="button" disabled={busy} onClick={() => void save(share ? "update" : "enable")}>
          {busy ? "Saving…" : share ? "Save contact settings" : "Enable public link"}
        </button>}
      </footer>}
      <p role="status">{status}</p>
    </div>}
  </WorkspaceDialog>;
}
