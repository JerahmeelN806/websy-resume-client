import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import PublicBrand from "../components/PublicBrand";
import { apiRequest, expireSession } from "../lib/api";
import { usePublicTheme } from "../lib/publicTheme";

type Mode = "forgot" | "reset" | "verify";
const labels = { forgot: "Reset your password", reset: "Choose a new password", verify: "Verify your email" };
const paths = { forgot: "forgot-password", reset: "reset-password", verify: "verify-email" };

export default function AccountRecovery({ mode }: { mode: Mode }) {
  usePublicTheme();
  const [token] = useState(() => new URLSearchParams(location.hash.slice(1)).get("token") ?? "");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const hasToken = /^[A-Za-z0-9_-]{43}$/.test(token);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || status || (mode !== "forgot" && !hasToken)) return;
    const input = Object.fromEntries(new FormData(event.currentTarget));
    if (mode === "reset" && input.password !== input.confirmation) { setError("The passwords do not match."); return; }
    setBusy(true);
    setError("");
    try {
      const result = await apiRequest<{ message?: string } | undefined>(`/api/account/${paths[mode]}`, {
        method: "POST",
        body: JSON.stringify(mode === "forgot" ? { email: input.email } : mode === "reset" ? { token, password: input.password } : { token }),
      });
      if (mode !== "forgot") history.replaceState(history.state, "", location.pathname);
      if (mode === "reset") expireSession();
      setStatus(result?.message ?? (mode === "verify" ? "Your email address is verified." : "Password updated. Sign in with your new password."));
    } catch (problem) { setError(problem instanceof Error ? problem.message : "Unable to complete this request."); }
    finally { setBusy(false); }
  }

  return <main className="websy-public wa-layout"><section className="wa-main">
    <header className="wa-header"><PublicBrand /></header>
    <div className="wa-content">
      <h1>{labels[mode]}</h1>
      {error && <p role="alert" className="wa-error">{error}</p>}
      {status ? <p role="status" className="wa-lead">{status}</p> : mode !== "forgot" && !hasToken
        ? <p role="alert" className="wa-lead">Open the complete link from your Websy Resume email.</p>
        : <form className="wa-form" onSubmit={event => void submit(event)} aria-busy={busy}>
          {mode === "forgot" && <label className="wa-field">Account email<input name="email" type="email" maxLength={254} required autoComplete="email" /></label>}
          {mode === "reset" && <>
            <label className="wa-field">New password<input type="password" name="password" minLength={8} maxLength={72} required autoComplete="new-password" /></label>
            <label className="wa-field">Repeat new password<input type="password" name="confirmation" minLength={8} maxLength={72} required autoComplete="new-password" /></label>
          </>}
          <button className="websy-button" type="submit" disabled={busy}>{busy ? "Working…" : mode === "forgot" ? "Request reset link" : mode === "reset" ? "Update password" : "Verify email"}</button>
        </form>}
      <p className="wa-foot"><Link to="/login">Back to sign in</Link>{mode === "reset" && !status && <> · <Link to="/forgot-password">Request a new link</Link></>}</p>
    </div>
  </section></main>;
}
