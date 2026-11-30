"use client";
import { useState } from "react";
import { Logo } from "../Logo";
import { api, PLACEMENT_LABEL, STATUS_LABEL, useApi } from "@/lib/client";
import { GamesTab } from "./GamesTab";

export type Standing = {
  rank: number; id: string; username: string; blocked: boolean; total: number; played: number; pending: number; rejected: number;
  results: { gameId: string; game: string; icon: string | null; placement: string; points: number }[];
};
export type AdminSub = {
  id: string; participantId: string; username: string; gameId: string; game: string; placement: string; status: string; points: number | null; createdAt: string;
};
export type AdminGame = {
  id: string; name: string; description: string; icon: string | null; active: boolean; submissionCount: number;
  pointsFirst: number | null; pointsSecond: number | null; pointsThird: number | null; pointsOther: number | null; pointsLoss: number | null;
};
type Settings = { published: boolean; ceremony: boolean; appUrl: string | null };

export function AdminApp() {
  const status = useApi<{ admin: boolean }>("/api/admin/login");
  if (status.loading) return null;
  if (!status.data?.admin) return <AdminLogin onDone={status.reload} />;
  return <Dashboard onLogout={status.reload} />;
}

function AdminLogin({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try { await api("/api/admin/login", "POST", { password }); onDone(); } catch (e) { setErr((e as Error).message); }
  }
  return (
    <div className="auth-wrap">
      <div className="center" style={{ paddingTop: "1rem" }}><Logo height={52} /></div>
      <form className="card accent stack" onSubmit={submit}>
        <h1>Admin-Bereich</h1>
        <label>Admin-Passwort
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus required />
        </label>
        {err && <div className="alert error" role="alert">{err}</div>}
        <button className="btn block">Anmelden</button>
      </form>
    </div>
  );
}

type Tab = "review" | "standings" | "games" | "people" | "publish";

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("review");
  const subs = useApi<AdminSub[]>("/api/admin/submissions", 10000);
  const pending = subs.data?.filter((s) => s.status === "pending").length ?? 0;
  const tabs: [Tab, string][] = [["review", "Prüfung"], ["standings", "Wertung"], ["games", "Spiele"], ["people", "Teilnehmer"], ["publish", "Veröffentlichung"]];

  return (
    <>
      <header className="topbar">
        <Logo variant="compact" height={34} />
        <div className="row">
          <strong className="muted">Admin</strong>
          <button className="btn ghost small" onClick={async () => { await api("/api/admin/login", "DELETE"); onLogout(); }}>Abmelden</button>
        </div>
      </header>
      <main className="container wide">
        <nav className="tabs" role="tablist">
          {tabs.map(([k, l]) => (
            <button key={k} className={`tab${tab === k ? " active" : ""}`} onClick={() => setTab(k)}>
              {l}{k === "review" && pending > 0 && <span className="badge">{pending}</span>}
            </button>
          ))}
        </nav>
        {tab === "review" && <ReviewTab subs={subs.data ?? []} reload={subs.reload} />}
        {tab === "standings" && <StandingsTab />}
        {tab === "games" && <GamesTab />}
        {tab === "people" && <PeopleTab />}
        {tab === "publish" && <PublishTab />}
      </main>
    </>
  );
}

// ── Prüfung ─────────────────────────────────────────────────────
function ReviewTab({ subs, reload }: { subs: AdminSub[]; reload: () => void }) {
  const [filter, setFilter] = useState<"pending" | "confirmed" | "rejected" | "all">("pending");
  const [edit, setEdit] = useState<AdminSub | null>(null);
  const [err, setErr] = useState("");
  const list = subs.filter((s) => filter === "all" || s.status === filter);

  async function act(id: string, patch: object) {
    setErr("");
    try { await api(`/api/admin/submissions/${id}`, "PATCH", patch); reload(); setEdit(null); } catch (e) { setErr((e as Error).message); }
  }
  async function del(s: AdminSub) {
    if (!confirm(`Einreichung von ${s.username} (${s.game}) wirklich löschen?`)) return;
    await api(`/api/admin/submissions/${s.id}`, "DELETE"); reload();
  }

  return (
    <div className="stack">
      <div className="row">
        {(["pending", "confirmed", "rejected", "all"] as const).map((f) => (
          <button key={f} className={`btn small ${filter === f ? "" : "ghost"}`} onClick={() => setFilter(f)}>
            {f === "all" ? "Alle" : STATUS_LABEL[f]} ({f === "all" ? subs.length : subs.filter((s) => s.status === f).length})
          </button>
        ))}
      </div>
      {err && <div className="alert error">{err}</div>}
      {edit && <EditSubmission sub={edit} onCancel={() => setEdit(null)} onSave={(p) => act(edit.id, p)} />}
      <div className="card table-wrap">
        <table>
          <thead><tr><th>Teilnehmer</th><th>Spiel</th><th>Ergebnis</th><th>Status</th><th>Punkte</th><th></th></tr></thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id}>
                <td><strong>{s.username}</strong></td>
                <td>{s.game}</td>
                <td>{PLACEMENT_LABEL[s.placement]}</td>
                <td><span className={`pill ${s.status}`}>{STATUS_LABEL[s.status]}</span></td>
                <td>{s.points ?? "–"}</td>
                <td>
                  <div className="row" style={{ flexWrap: "nowrap" }}>
                    {s.status !== "confirmed" && <button className="btn good small" onClick={() => act(s.id, { status: "confirmed" })}>Bestätigen</button>}
                    {s.status !== "rejected" && <button className="btn secondary small" onClick={() => act(s.id, { status: "rejected" })}>Ablehnen</button>}
                    <button className="btn ghost small" onClick={() => setEdit(s)}>Ändern</button>
                    <button className="btn ghost small" onClick={() => del(s)} aria-label="Löschen">🗑</button>
                  </div>
                </td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={6} className="muted">Keine Einträge.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function EditSubmission({ sub, onSave, onCancel }: { sub: AdminSub; onSave: (p: object) => void; onCancel: () => void }) {
  const games = useApi<AdminGame[]>("/api/admin/games");
  const people = useApi<{ id: string; username: string }[]>("/api/admin/participants");
  const [f, setF] = useState({ participantId: sub.participantId, gameId: sub.gameId, placement: sub.placement, status: sub.status });
  return (
    <div className="card accent stack">
      <h3>Ergebnis korrigieren</h3>
      <div className="row">
        <label className="grow">Teilnehmer
          <select value={f.participantId} onChange={(e) => setF({ ...f, participantId: e.target.value })}>
            {people.data?.map((p) => <option key={p.id} value={p.id}>{p.username}</option>)}
          </select>
        </label>
        <label className="grow">Spiel
          <select value={f.gameId} onChange={(e) => setF({ ...f, gameId: e.target.value })}>
            {games.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
        <label className="grow">Platzierung
          <select value={f.placement} onChange={(e) => setF({ ...f, placement: e.target.value })}>
            {Object.entries(PLACEMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="grow">Status
          <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      <div className="row"><button className="btn" onClick={() => onSave(f)}>Speichern</button><button className="btn ghost" onClick={onCancel}>Abbrechen</button></div>
    </div>
  );
}

// ── Gesamtwertung ───────────────────────────────────────────────
function StandingsTab() {
  const st = useApi<Standing[]>("/api/admin/standings", 10000);
  const games = useApi<AdminGame[]>("/api/admin/games");
  const rows = st.data ?? [];
  return (
    <div className="stack">
      <div className="card table-wrap">
        <table>
          <thead>
            <tr><th>#</th><th>Teilnehmer</th><th>Punkte</th><th>Gespielt</th><th>Offen</th><th>Abgelehnt</th>{games.data?.map((g) => <th key={g.id}>{g.icon} {g.name}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} style={r.blocked ? { opacity: .5 } : undefined}>
                <td>{r.rank}</td><td><strong>{r.username}</strong>{r.blocked && " (gesperrt)"}</td>
                <td className="pts">{r.total}</td><td>{r.played}</td><td>{r.pending}</td><td>{r.rejected}</td>
                {games.data?.map((g) => {
                  const xs = r.results.filter((y) => y.gameId === g.id);
                  const sum = xs.reduce((a, y) => a + y.points, 0);
                  return <td key={g.id}>{xs.length ? `${sum}${xs.length > 1 ? ` (${xs.length}×)` : ""}` : "–"}</td>;
                })}
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6} className="muted">Noch keine Teilnehmer.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="muted">Es zählen ausschließlich bestätigte Ergebnisse.</p>
    </div>
  );
}

// ── Teilnehmer ──────────────────────────────────────────────────
type Person = { id: string; username: string; blocked: boolean; total: number; played: number };

function PeopleTab() {
  const people = useApi<Person[]>("/api/admin/participants");
  const [q, setQ] = useState("");
  const [code, setCode] = useState<{ username: string; code: string } | null>(null);
  const [err, setErr] = useState("");
  const list = (people.data ?? []).filter((p) => p.username.toLowerCase().includes(q.toLowerCase()));

  async function run(fn: () => Promise<unknown>) {
    setErr("");
    try { await fn(); people.reload(); } catch (e) { setErr((e as Error).message); }
  }

  return (
    <div className="stack">
      <input type="search" placeholder="Teilnehmer suchen …" value={q} onChange={(e) => setQ(e.target.value)} />
      {err && <div className="alert error">{err}</div>}
      {code && (
        <div className="card accent stack center">
          <div>Einmal-Code für <strong>{code.username}</strong> (15 Min. gültig, wird nur jetzt angezeigt)</div>
          <div className="score" style={{ fontSize: "3rem", letterSpacing: ".3em" }}>{code.code}</div>
          <p className="muted" style={{ margin: 0 }}>Teilnehmer öffnet <strong>/reset</strong> und gibt Benutzername + Code ein.</p>
          <button className="btn ghost small" onClick={() => setCode(null)}>Schließen</button>
        </div>
      )}
      <div className="card table-wrap">
        <table>
          <thead><tr><th>Benutzername</th><th>Punkte</th><th>Gespielt</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td><strong>{p.username}</strong></td><td>{p.total}</td><td>{p.played}</td>
                <td>{p.blocked ? <span className="pill rejected">Gesperrt</span> : <span className="pill confirmed">Aktiv</span>}</td>
                <td>
                  <div className="row" style={{ flexWrap: "nowrap" }}>
                    <button className="btn secondary small" onClick={() => run(async () => { const r = await api<{ code: string }>(`/api/admin/participants/${p.id}/reset`, "POST"); setCode({ username: p.username, code: r.code }); })}>Passwort zurücksetzen</button>
                    <button className="btn ghost small" onClick={() => run(() => api(`/api/admin/participants/${p.id}`, "PATCH", { blocked: !p.blocked }))}>{p.blocked ? "Entsperren" : "Sperren"}</button>
                    <button className="btn ghost small" aria-label="Löschen" onClick={() => { if (confirm(`${p.username} und alle Ergebnisse endgültig löschen?`)) run(() => api(`/api/admin/participants/${p.id}`, "DELETE")); }}>🗑</button>
                  </div>
                </td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={5} className="muted">Keine Teilnehmer gefunden.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Veröffentlichung, Siegerehrung, QR ──────────────────────────
function PublishTab() {
  const s = useApi<Settings>("/api/admin/settings");
  const [err, setErr] = useState("");
  async function set(patch: Partial<Settings>) {
    setErr("");
    try { s.setData(await api<Settings>("/api/admin/settings", "PATCH", patch)); } catch (e) { setErr((e as Error).message); }
  }
  if (!s.data) return null;
  const { published, ceremony, appUrl } = s.data;
  return (
    <div className="stack">
      {err && <div className="alert error">{err}</div>}
      <div className="card stack">
        <h2>Rangliste</h2>
        <p className="muted" style={{ margin: 0 }}>Solange sie nicht veröffentlicht ist, sehen Teilnehmer weder die Wertung noch fremde Punktestände.</p>
        <div className="row between">
          <span className={`pill ${published ? "confirmed" : "pending"}`}>{published ? "Veröffentlicht" : "Nicht veröffentlicht"}</span>
          <button className="btn" onClick={() => set({ published: !published })}>{published ? "Veröffentlichung zurücknehmen" : "Rangliste veröffentlichen"}</button>
        </div>
      </div>
      <div className="card stack">
        <h2>Siegerehrung</h2>
        <div className="row between">
          <span className={`pill ${ceremony ? "confirmed" : "pending"}`}>{ceremony ? "Freigegeben" : "Gesperrt"}</span>
          <div className="row">
            <a className="btn ghost" href="/siegerehrung" target="_blank" rel="noreferrer">Vorschau öffnen</a>
            <button className="btn" onClick={() => set({ ceremony: !ceremony })}>{ceremony ? "Freigabe zurücknehmen" : "Siegerehrung freigeben"}</button>
          </div>
        </div>
      </div>
      <div className="card stack center">
        <h2>Teilnahme-Link &amp; QR-Code</h2>
        {appUrl ? (
          <>
            <a href={appUrl}>{appUrl}</a>
            <div><span className="qr-box"><img src="/api/admin/qr" alt={`QR-Code für ${appUrl}`} /></span></div>
            <div className="row no-print" style={{ justifyContent: "center" }}>
              <a className="btn" href="/api/admin/qr?format=png" download>PNG herunterladen</a>
              <button className="btn ghost" onClick={() => window.print()}>Drucken</button>
              <button className="btn ghost" onClick={() => navigator.clipboard?.writeText(appUrl)}>Link kopieren</button>
            </div>
          </>
        ) : (
          <div className="alert error">Keine Produktions-URL konfiguriert. Setze <code>APP_URL</code> in den Vercel-Umgebungsvariablen (lokale Adressen werden nie verwendet).</div>
        )}
      </div>
    </div>
  );
}
