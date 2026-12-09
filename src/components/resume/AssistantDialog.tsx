import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../../lib/api";
import WorkspaceDialog from "../WorkspaceDialog";

const tasks = [
  ["summary", "Professional summary"], ["bullet", "Experience bullet"], ["grammar", "Grammar and spelling"],
  ["rewrite", "Clearer wording"], ["skills", "Skills to review"], ["tailor", "Tailoring ideas"],
  ["letter", "Cover letter"], ["interview", "Interview practice"],
] as const;
type Task = typeof tasks[number][0];

export default function AssistantDialog({ close, task: initialTask, starter, apply, applyLabel }: {
  close: () => void; task: Task; starter: string; apply?: (text: string) => void; applyLabel?: string;
}) {
  const [availability, setAvailability] = useState<{ available: boolean; provider: string | null }>();
  const [task, setTask] = useState<Task>(initialTask);
  const [content, setContent] = useState(starter.slice(0, 10_000));
  const [context, setContext] = useState("");
  const [consent, setConsent] = useState(false);
  const [suggestion, setSuggestion] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest<{ available: boolean; provider: string | null }>("/api/assistant/availability", { signal: controller.signal })
      .then(value => { if (!controller.signal.aborted) setAvailability(value); })
      .catch((problem: unknown) => { if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : "Unable to check assistant availability."); });
    return () => controller.abort();
  }, [retry]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!consent || busy || !availability?.available) return;
    setBusy(true);
    setError("");
    setNotice("");
    setSuggestion("");
    setConsent(false);
    try {
      const result = await apiRequest<{ suggestion: string }>("/api/assistant/suggest", {
        method: "POST", body: JSON.stringify({ task, content, context, consent: true }), signal: AbortSignal.timeout(22_000),
      });
      setSuggestion(result.suggestion);
    } catch (problem) { setError(problem instanceof Error ? problem.message : "Unable to request a suggestion."); }
    finally { setBusy(false); }
  }

  return <WorkspaceDialog title="Writing assistant" onClose={close} busy={busy} className="wre-check">
    {!availability && !error && <p role="status">Checking availability…</p>}
    {error && <p className="wd-error" role="alert">{error}</p>}
    {!availability && error && <button className="wd-control" type="button" onClick={() => { setError(""); setRetry(value => value + 1); }}>Retry</button>}
    {availability && !availability.available && <p>The assistant has not been configured for this server. You can keep editing and use the built-in resume check.</p>}
    {availability?.available && <form className="wre-tailor" onSubmit={event => void submit(event)}>
      <label className="wd-field">Task<select value={task} disabled={busy} onChange={event => { setTask(event.target.value as Task); setSuggestion(""); setConsent(false); }}>
        {tasks.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <label className="wd-field">Text to send<textarea rows={5} required minLength={10} maxLength={10_000} value={content} disabled={busy} onChange={event => { setContent(event.target.value); setConsent(false); }} /></label>
      <label className="wd-field">Optional context<textarea rows={3} maxLength={8000} value={context} disabled={busy} onChange={event => { setContext(event.target.value); setConsent(false); }} /></label>
      <p>Review the text above and remove contact details or other personal information you don’t need to share.</p>
      <label className="wre-tailor-toggle"><input type="checkbox" checked={consent} disabled={busy} onChange={event => setConsent(event.target.checked)} /> I agree to send the text and context above to {availability.provider} for this request.</label>
      <button type="submit" className="websy-button" disabled={!consent || busy || content.trim().length < 10}>{busy ? "Generating…" : "Get suggestion"}</button>
    </form>}
    {suggestion && <div className="wre-tailor">
      <label className="wd-field">Review suggestion<textarea value={suggestion} rows={6} maxLength={10_000} onChange={event => setSuggestion(event.target.value)} /></label>
      <p>Check that the wording reflects your own experience before using it.</p>
      <footer><button className="wd-control" type="button" onClick={() => {
        void navigator.clipboard.writeText(suggestion).then(() => setNotice("Suggestion copied.")).catch(() => setNotice("Select the suggestion and copy it using your device."));
      }}>Copy suggestion</button>
      {apply && (task === initialTask || task === "rewrite" || task === "grammar") &&
        <button type="button" className="websy-button" onClick={() => { apply(suggestion); close(); }}>{applyLabel ?? "Apply suggestion"}</button>}</footer>
    </div>}
    <p role="status">{notice}</p>
  </WorkspaceDialog>;
}
