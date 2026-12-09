import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Download, Fingerprint, Lock, Monitor, UserRound } from "lucide-react";
import WorkspaceDialog from "../components/WorkspaceDialog";
import { useAuth } from "../context/useAuth";
import { apiRequest, expireSession } from "../lib/api";
import { defaultTemplate, resolveTemplate, resumeTemplates } from "../lib/resumeTemplates";
import { usePublicTheme } from "../lib/publicTheme";
import type { AccountPreferences, User } from "../types/resume";
import "./settings.css";

type Account = { user: User; emailAvailable: boolean };
type Session = { id: string; device: string | null; createdAt: string; expiresAt: string; current: boolean };
const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const tabs = [["profile", "Profile", UserRound], ["preferences", "Preferences", Monitor], ["security", "Security", Lock], ["data", "Account data", Fingerprint]] as const;
const failure = (problem: unknown) => problem instanceof Error ? problem.message : "Unable to complete this request.";

export default function Settings() {
  const { theme, setTheme } = usePublicTheme();
  const { updateUser } = useAuth();
  const navigate = useNavigate();
  const [account, setAccount] = useState<Account | null>(null);
  const [sessions, setSessions] = useState<Session[]>();
  const [preferences, setPreferences] = useState<AccountPreferences>({
    theme, defaultTemplate, paperSize: "A4", allowPublicSharing: true,
  });
  const [tab, setTab] = useState<typeof tabs[number][0]>("profile");
  const [loadError, setLoadError] = useState("");
  const [sessionError, setSessionError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const active = useRef(false);

  const loadSessions = useCallback(async (signal?: AbortSignal) => {
    try {
      const result = await apiRequest<{ sessions: Session[] }>("/api/account/sessions", { signal });
      if (!signal?.aborted) { setSessions(result.sessions); setSessionError(""); }
    } catch (problem) { if (!signal?.aborted) setSessionError(failure(problem)); }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest<Account>("/api/account", { signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return;
      setAccount(result);
      setLoadError("");
      const saved = result.user.preferences;
      setPreferences(previous => ({
        theme: saved?.theme === "light" || saved?.theme === "dark" || saved?.theme === "system" ? saved.theme : previous.theme,
        defaultTemplate: resolveTemplate(saved?.defaultTemplate) ?? defaultTemplate,
        paperSize: saved?.paperSize === "Letter" ? "Letter" : "A4",
        allowPublicSharing: saved?.allowPublicSharing !== false,
      }));
    }).catch((problem: unknown) => { if (!controller.signal.aborted) setLoadError(failure(problem)); });
    queueMicrotask(() => { if (!controller.signal.aborted) void loadSessions(controller.signal); });
    return () => controller.abort();
  }, [refresh, loadSessions]);

  async function run(action: () => Promise<void>, success?: string) {
    if (active.current) return;
    active.current = true;
    setError("");
    setNotice("");
    setBusy(true);
    try { await action(); if (success) setNotice(success); }
    catch (problem) { setError(failure(problem)); }
    finally { active.current = false; setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>, action: (input: Record<string, FormDataEntryValue>) => Promise<void>, success?: string) {
    event.preventDefault();
    const form = event.currentTarget;
    void run(() => action(Object.fromEntries(new FormData(form))), success);
  }

  async function patch(input: object) {
    const result = await apiRequest<{ user: User }>("/api/account", { method: "PATCH", body: JSON.stringify(input) });
    setAccount(previous => previous ? { ...previous, user: result.user } : previous);
    updateUser(result.user);
  }

  function endSession() {
    expireSession();
    navigate("/login", { replace: true });
  }

  return <main className="websy-public wd-library wt-settings">
    <Link to="/dashboard" className="wd-control"><ArrowLeft size={16} /> Documents</Link>
    <header className="wd-heading"><h1>Settings</h1></header>
    {!account && (loadError ? <p role="alert">{loadError} <button type="button" className="wd-control" onClick={() => { setLoadError(""); setRefresh(value => value + 1); }}>Retry</button></p> : <p role="status">Loading settings…</p>)}
    {account && <div className="wt-layout">
      <nav aria-label="Settings pages">{tabs.map(([id, label, Icon]) => <button key={id} type="button" aria-pressed={id === tab} disabled={busy} onClick={() => {
        setError(""); setNotice(""); setTab(id);
      }}><Icon size={17} /> {label}</button>)}</nav>
      <div className="wt-content">
        {notice && <p className="wd-notice" role="status">{notice}</p>}
        {error && !deleting && <p className="wd-error" role="alert">{error}</p>}
        {tab === "profile" && <>
          <h2>Profile</h2>
          <form className="wt-form" key={account.user.email} onSubmit={event => submit(event, async values => {
            const { currentPassword, ...details } = values;
            await patch({ ...details, ...(currentPassword ? { currentPassword } : {}), ...(details.username ? {} : { username: undefined }) });
          }, "Profile saved.")}>
            <fieldset disabled={busy}>
              <label className="wd-field">Full name<input name="name" required maxLength={100} defaultValue={account.user.name} autoComplete="name" /></label>
              <label className="wd-field">Username<input name="username" minLength={3} maxLength={30} defaultValue={account.user.username ?? ""} autoComplete="username" /></label>
              <label className="wd-field">Email address<input type="email" name="email" required maxLength={254} defaultValue={account.user.email} autoComplete="email" /></label>
              <label className="wd-field">Current password for email changes<input type="password" name="currentPassword" autoComplete="current-password" /></label>
            </fieldset>
            <button type="submit" className="websy-button" disabled={busy}>Save profile</button>
          </form>
          <section className="wt-group">
            <h3>Email verification</h3>
            <p>{account.user.emailVerifiedAt ? "Your email address is verified." : "Your email address is awaiting verification."}</p>
            {!account.user.emailVerifiedAt && (account.emailAvailable ? <button className="wd-control" type="button" disabled={busy} onClick={() => void run(async () => {
              const result = await apiRequest<{ message: string }>("/api/account/resend-verification", { method: "POST" });
              setNotice(result.message);
            })}>Send verification email</button> : <p>Email delivery is unavailable on this server.</p>)}
          </section>
        </>}
        {tab === "preferences" && <>
          <h2>Preferences</h2>
          <form className="wt-form" onSubmit={event => {
            event.preventDefault();
            void run(async () => { await patch({ preferences }); setTheme(preferences.theme); }, "Preferences saved.");
          }}>
            <fieldset disabled={busy}>
              <label className="wd-field">Appearance<select value={preferences.theme} onChange={event => setPreferences({ ...preferences, theme: event.target.value as AccountPreferences["theme"] })}>
                <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
              </select></label>
              <label className="wd-field">Default resume template<select value={preferences.defaultTemplate} onChange={event => setPreferences({ ...preferences, defaultTemplate: resolveTemplate(event.target.value) ?? defaultTemplate })}>
                {resumeTemplates.map(template => <option key={template}>{template}</option>)}</select></label>
              <label className="wd-field">Default paper size<select value={preferences.paperSize} onChange={event => setPreferences({ ...preferences, paperSize: event.target.value === "Letter" ? "Letter" : "A4" })}>
                <option value="A4">A4</option><option value="Letter">US Letter</option></select></label>
              <label className="wt-check"><input type="checkbox" checked={preferences.allowPublicSharing} onChange={event => setPreferences({ ...preferences, allowPublicSharing: event.target.checked })} /> Allow public resume links</label>
              <p>Turning this off revokes existing public links.</p>
            </fieldset>
            <button type="submit" className="websy-button" disabled={busy}>Save preferences</button>
          </form>
        </>}
        {tab === "security" && <>
          <h2>Security</h2>
          <section className="wt-group">
            <h3>Change password</h3>
            <p>Changing your password signs out every session. Use 8 or more characters, up to 72 bytes.</p>
            <form className="wt-form" onSubmit={event => submit(event, async input => {
              await apiRequest("/api/account/password", { method: "POST", body: JSON.stringify(input) });
              endSession();
            })}>
              <fieldset disabled={busy}>
                <label className="wd-field">Current password<input name="currentPassword" type="password" required autoComplete="current-password" /></label>
                <label className="wd-field">New password<input name="password" type="password" minLength={8} maxLength={72} required autoComplete="new-password" /></label>
              </fieldset>
              <button type="submit" className="websy-button" disabled={busy}>Change password</button>
            </form>
          </section>
          <section className="wt-group">
            <h3>Sessions</h3>
            {sessionError ? <p role="alert">{sessionError} <button type="button" className="wd-control" onClick={() => void loadSessions()}>Retry</button></p>
              : !sessions ? <p role="status">Loading sessions…</p>
                : sessions.length === 0 ? <p>Sign in again to make your current browser manageable here.</p>
                  : <ul className="wt-sessions">{sessions.map(session => <li key={session.id}>
                    <div><strong>{session.current ? "Current session" : "Signed-in device"}</strong>{session.device && <small>{session.device}</small>}
                      <small>Signed in {date.format(new Date(session.createdAt))} · Expires {date.format(new Date(session.expiresAt))}</small></div>
                    <button type="button" className="wd-control" disabled={busy} onClick={() => void run(async () => {
                      await apiRequest(`/api/account/sessions/${session.id}`, { method: "DELETE" });
                      if (session.current) endSession();
                      else await loadSessions();
                    }, "Session revoked.")}>Revoke</button>
                  </li>)}</ul>}
          </section>
        </>}
        {tab === "data" && <>
          <h2>Account data</h2>
          <section className="wt-group"><h3>Export your data</h3>
            <p>Download your profile and saved career documents as JSON.</p>
            <button type="button" className="wd-control" disabled={busy} onClick={() => void run(async () => {
              const exported = await apiRequest<unknown>("/api/account/export");
              const url = URL.createObjectURL(new Blob([JSON.stringify(exported, null, 2)], { type: "application/json" }));
              const link = document.createElement("a");
              link.href = url; link.download = "websy-account-export.json"; link.click();
              window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
            }, "Account export downloaded.")}><Download size={16} /> Download account data</button>
          </section>
          <section className="wt-group"><h3>Delete account</h3><p>Delete your account, documents, application records and public links permanently.</p>
            <button className="wd-destructive" type="button" disabled={busy} onClick={() => { setError(""); setDeleting(true); }}>Delete account…</button>
          </section>
        </>}
      </div>
    </div>}
    {deleting && <WorkspaceDialog title="Delete account" busy={busy} onClose={() => { setDeleting(false); setError(""); }}>
      <form className="wt-form" onSubmit={event => submit(event, async input => {
        await apiRequest("/api/account", { method: "DELETE", body: JSON.stringify(input) });
        endSession();
      })}>
        <p>This permanently deletes the account and everything saved in it.</p>
        <fieldset disabled={busy}>
          <label className="wd-field">Current password<input name="currentPassword" type="password" required autoComplete="current-password" /></label>
          <label className="wd-field">Type DELETE to confirm<input name="confirmation" required pattern="DELETE" autoComplete="off" /></label>
        </fieldset>
        {error && <p role="alert" className="wd-error">{error}</p>}
        <footer><button type="button" className="wd-control" disabled={busy} onClick={() => { setDeleting(false); setError(""); }}>Cancel</button>
          <button type="submit" className="wd-destructive" disabled={busy}>Permanently delete account</button></footer>
      </form>
    </WorkspaceDialog>}
  </main>;
}
