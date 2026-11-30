"use client";
import Link from "next/link";
import { useState } from "react";
import { Logo } from "@/components/Logo";
import { api } from "@/lib/client";

export default function ResetPage() {
  const [f, setF] = useState({ username: "", code: "", password: "", passwordConfirm: "" });
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try { await api("/api/auth/reset", "POST", f); setDone(true); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <div className="auth-wrap">
      <div className="center" style={{ paddingTop: "1rem" }}><Logo height={56} /></div>
      <div className="card accent stack">
        <h1>Neues Passwort festlegen</h1>
        {done ? (
          <>
            <div className="alert ok">Dein Passwort wurde geändert. Du bist jetzt angemeldet – alle deine Punkte sind erhalten.</div>
            <Link className="btn block" href="/">Weiter zur App</Link>
          </>
        ) : (
          <form onSubmit={submit} className="stack">
            <p className="muted" style={{ margin: 0 }}>Gib den 6-stelligen Code ein, den du vom Admin bekommen hast (15 Minuten gültig).</p>
            <label>Benutzername
              <input type="text" autoCapitalize="none" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} required />
            </label>
            <label>Code
              <input className="code-input" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.replace(/\D/g, "") })} required />
            </label>
            <label>Neues Passwort
              <input type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
            </label>
            <label>Passwort wiederholen
              <input type="password" autoComplete="new-password" value={f.passwordConfirm} onChange={(e) => setF({ ...f, passwordConfirm: e.target.value })} required />
            </label>
            {err && <div className="alert error" role="alert">{err}</div>}
            <button className="btn block" disabled={busy}>{busy ? "Bitte warten …" : "Passwort speichern"}</button>
            <Link className="center" href="/">Zurück zur Anmeldung</Link>
          </form>
        )}
      </div>
    </div>
  );
}
