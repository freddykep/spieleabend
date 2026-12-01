"use client";
import Link from "next/link";
import { useState } from "react";
import { api, STATUS_LABEL, PLACEMENT_LABEL, useApi } from "@/lib/client";
import { Leaderboard, type PublicRow } from "./Leaderboard";
import { Logo } from "./Logo";

type Me = { user: { id: string; username: string; points?: number } | null; published: boolean; ceremony: boolean };
type GameOpt = { id: string; name: string; description: string; icon: string | null; options: { placement: string; label: string }[] };
type Sub = { id: string; gameId: string; game: string; icon: string | null; placement: string; status: string; points?: number | null; createdAt: string };

export function ParticipantApp() {
  const me = useApi<Me>("/api/auth/me", 20000);
  if (me.loading && !me.data) return <div className="center" style={{ padding: "4rem" }}><Logo variant="winner" height={44} /></div>;
  if (!me.data?.user) return <AuthScreen onDone={me.reload} />;
  return <Home me={me.data as Me & { user: NonNullable<Me["user"]> }} reload={me.reload} />;
}

function AuthScreen({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [f, setF] = useState({ username: "", password: "", passwordConfirm: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      await api(mode === "login" ? "/api/auth/login" : "/api/auth/register", "POST", f);
      onDone();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="auth-wrap">
      <div className="center" style={{ paddingTop: "1rem" }}><Logo height={56} /></div>
      <div className="card accent stack">
        <div>
          <h1>{mode === "login" ? "Willkommen zurück!" : "Mach mit!"}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {mode === "login" ? "Melde dich an, um deine Ergebnisse einzutragen." : "Wähle einen Benutzernamen und ein Passwort – schon bist du dabei."}
          </p>
        </div>
        <div className="tabs" role="tablist" style={{ margin: 0 }}>
          <button className={`tab${mode === "login" ? " active" : ""}`} onClick={() => { setMode("login"); setErr(""); }}>Anmelden</button>
          <button className={`tab${mode === "register" ? " active" : ""}`} onClick={() => { setMode("register"); setErr(""); }}>Registrieren</button>
        </div>
        <form onSubmit={submit} className="stack">
          <label>Benutzername
            <input type="text" autoComplete="username" autoCapitalize="none" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} required />
          </label>
          <label>Passwort
            <input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
          </label>
          {mode === "register" && (
            <label>Passwort wiederholen
              <input type="password" autoComplete="new-password" value={f.passwordConfirm} onChange={(e) => setF({ ...f, passwordConfirm: e.target.value })} required />
            </label>
          )}
          {err && <div className="alert error" role="alert">{err}</div>}
          <button className="btn block" disabled={busy}>{busy ? "Bitte warten …" : mode === "login" ? "Anmelden" : "Konto erstellen"}</button>
        </form>
        {mode === "login" && <p className="center muted" style={{ margin: 0 }}>Passwort vergessen? <Link href="/reset">Code vom Admin einlösen</Link></p>}
      </div>
    </div>
  );
}

function Home({ me, reload }: { me: Me & { user: NonNullable<Me["user"]> }; reload: () => void }) {
  const [tab, setTab] = useState<"play" | "mine" | "rank">("play");
  const subs = useApi<Sub[]>("/api/submissions", 15000);
  const pending = subs.data?.filter((s) => s.status === "pending").length ?? 0;

  async function logout() {
    await api("/api/auth/logout", "POST");
    reload();
  }

  return (
    <>
      <header className="topbar">
        <Logo variant="compact" height={34} />
        <div className="row">
          <span className="muted" style={{ fontWeight: 700 }}>{me.user.username}</span>
          <button className="btn ghost small" onClick={logout}>Abmelden</button>
        </div>
      </header>
      <main className="container stack">
        <section className="hero">
          <div className="muted" style={{ color: "var(--pink)" }}>Dein Punktestand</div>
          <div className="big">{me.user.points ?? "–"}</div>
          {me.user.points === undefined && <div style={{ opacity: .85 }}>Deine Punkte werden mit der Veröffentlichung der Rangliste sichtbar.</div>}
          <div style={{ opacity: .85 }}>{pending > 0 ? `${pending} Ergebnis${pending === 1 ? "" : "se"} warten auf Bestätigung` : "Viel Erfolg heute Abend!"}</div>
        </section>
        {me.ceremony && <Link className="btn secondary" href="/siegerehrung">🏆 Zur Siegerehrung</Link>}
        <nav className="tabs" role="tablist">
          <button className={`tab${tab === "play" ? " active" : ""}`} onClick={() => setTab("play")}>Ergebnis eintragen</button>
          <button className={`tab${tab === "mine" ? " active" : ""}`} onClick={() => setTab("mine")}>Meine Ergebnisse{pending > 0 && <span className="badge">{pending}</span>}</button>
          {me.published && <button className={`tab${tab === "rank" ? " active" : ""}`} onClick={() => setTab("rank")}>Rangliste</button>}
        </nav>
        {tab === "play" && <SubmitFlow subs={subs.data ?? []} onSubmitted={() => { subs.reload(); reload(); setTab("mine"); }} />}
        {tab === "mine" && <MySubmissions subs={subs.data ?? []} />}
        {tab === "rank" && me.published && <PublicRanking me={me.user.username} />}
      </main>
    </>
  );
}

function SubmitFlow({ subs, onSubmitted }: { subs: Sub[]; onSubmitted: () => void }) {
  const countByGame = new Map<string, number>();
  for (const s of subs) if (s.status !== "rejected") countByGame.set(s.gameId, (countByGame.get(s.gameId) ?? 0) + 1);
  const games = useApi<GameOpt[]>("/api/games", 30000);
  const [gameId, setGameId] = useState<string | null>(null);
  const [placement, setPlacement] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const game = games.data?.find((g) => g.id === gameId);

  async function send() {
    if (!gameId || !placement) return;
    setBusy(true); setErr("");
    try {
      await api("/api/submissions", "POST", { gameId, placement });
      setMsg("Dein Ergebnis wurde eingereicht und wartet auf die Bestätigung durch den Admin.");
      setGameId(null); setPlacement(null);
      setTimeout(onSubmitted, 1800);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  if (msg) return <div className="alert ok" role="status" style={{ fontSize: "1.05rem" }}>✅ {msg}</div>;
  if (games.loading) return <p className="muted">Lade Spiele …</p>;
  if (!games.data?.length) return <div className="card muted">Aktuell sind keine Spiele freigeschaltet.</div>;

  return (
    <div className="stack">
      <div className="card stack">
        <h2>1 · Spiel auswählen</h2>
        <div className="game-grid">
          {games.data.map((g) => (
            <button key={g.id} className={`game-tile${gameId === g.id ? " selected" : ""}`} onClick={() => { setGameId(g.id); setPlacement(null); setErr(""); }}>
              <span className="ic">{g.icon || "🎲"}</span>
              {g.name}
              {(countByGame.get(g.id) ?? 0) > 0 && <span className="muted">{countByGame.get(g.id)}× gespielt</span>}
            </button>
          ))}
        </div>
        {game?.description && <p className="muted" style={{ margin: 0 }}>{game.description}</p>}
      </div>
      {game && (
        <div className="card stack">
          <h2>2 · Dein Ergebnis</h2>
          <div className="opt-list">
            {game.options.map((o) => (
              <button key={o.placement} className={`opt${placement === o.placement ? " selected" : ""}`} onClick={() => setPlacement(o.placement)}>
                <span>{o.label}</span>
              </button>
            ))}
          </div>
          {err && <div className="alert error" role="alert">{err}</div>}
          <button className="btn block" disabled={!placement || busy} onClick={send}>{busy ? "Wird gesendet …" : "3 · Ergebnis einreichen"}</button>
        </div>
      )}
    </div>
  );
}

function MySubmissions({ subs }: { subs: Sub[] }) {
  if (!subs.length) return <div className="card muted">Du hast noch keine Ergebnisse eingereicht.</div>;
  return (
    <div className="stack">
      {subs.map((s) => (
        <div key={s.id} className="card row between">
          <div>
            <strong style={{ color: "var(--wine)" }}>{s.icon} {s.game}</strong>
            <div className="muted">{PLACEMENT_LABEL[s.placement]}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <span className={`pill ${s.status}`}>{STATUS_LABEL[s.status]}</span>
            {s.status === "confirmed" && typeof s.points === "number" && <div className="pts">+{s.points} Punkte</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

function PublicRanking({ me }: { me: string }) {
  const lb = useApi<PublicRow[]>("/api/leaderboard", 15000);
  if (lb.error) return <div className="alert error">{lb.error.message}</div>;
  return <Leaderboard rows={lb.data ?? []} me={me} />;
}
