"use client";
import { useState } from "react";
import { api, useApi } from "@/lib/client";
import type { AdminGame } from "./AdminApp";

type Form = {
  id?: string; name: string; description: string; icon: string; active: boolean;
  pointsFirst: string; pointsSecond: string; pointsThird: string; pointsOther: string; pointsLoss: string;
};
const empty: Form = { name: "", description: "", icon: "", active: true, pointsFirst: "10", pointsSecond: "6", pointsThird: "3", pointsOther: "1", pointsLoss: "0" };

const FIELDS: [keyof Form, string][] = [
  ["pointsFirst", "Platz 1"], ["pointsSecond", "Platz 2"], ["pointsThird", "Platz 3"], ["pointsOther", "Weitere Platzierung"], ["pointsLoss", "Verloren"],
];

const toForm = (g: AdminGame): Form => ({
  id: g.id, name: g.name, description: g.description, icon: g.icon ?? "", active: g.active,
  pointsFirst: g.pointsFirst?.toString() ?? "", pointsSecond: g.pointsSecond?.toString() ?? "", pointsThird: g.pointsThird?.toString() ?? "",
  pointsOther: g.pointsOther?.toString() ?? "", pointsLoss: g.pointsLoss?.toString() ?? "",
});
const num = (s: string) => (s.trim() === "" ? null : Number(s));

export function GamesTab() {
  const games = useApi<AdminGame[]>("/api/admin/games");
  const [form, setForm] = useState<Form | null>(null);
  const [err, setErr] = useState("");

  async function save() {
    if (!form) return;
    setErr("");
    const { id, ...rest } = form;
    const payload = {
      name: rest.name, description: rest.description, icon: rest.icon || null, active: rest.active,
      pointsFirst: num(rest.pointsFirst), pointsSecond: num(rest.pointsSecond), pointsThird: num(rest.pointsThird),
      pointsOther: num(rest.pointsOther), pointsLoss: num(rest.pointsLoss),
    };
    try {
      await api(id ? `/api/admin/games/${id}` : "/api/admin/games", id ? "PATCH" : "POST", payload);
      setForm(null); games.reload();
    } catch (e) { setErr((e as Error).message); }
  }

  async function toggle(g: AdminGame) {
    const f = toForm(g);
    await api(`/api/admin/games/${g.id}`, "PATCH", { ...g, icon: g.icon, active: !g.active, description: f.description });
    games.reload();
  }

  async function remove(g: AdminGame) {
    if (!confirm(`„${g.name}“ löschen? Damit werden auch ${g.submissionCount} zugehörige Einreichungen gelöscht.`)) return;
    await api(`/api/admin/games/${g.id}`, "DELETE"); games.reload();
  }

  return (
    <div className="stack">
      {!form && <div><button className="btn" onClick={() => setForm(empty)}>+ Spiel hinzufügen</button></div>}
      {form && (
        <div className="card accent stack">
          <h2>{form.id ? "Spiel bearbeiten" : "Neues Spiel"}</h2>
          <div className="row">
            <label className="grow">Name<input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label style={{ width: 110 }}>Icon (Emoji)<input type="text" value={form.icon} maxLength={8} onChange={(e) => setForm({ ...form, icon: e.target.value })} /></label>
          </div>
          <label>Beschreibung<input type="text" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <div>
            <strong style={{ color: "var(--wine)" }}>Punktevergabe</strong>
            <p className="muted" style={{ margin: ".2rem 0 .6rem" }}>Leer lassen = Platzierung wird den Teilnehmern nicht angeboten.</p>
            <div className="row">
              {FIELDS.map(([k, label]) => (
                <label key={k} style={{ flex: "1 1 120px" }}>{label}
                  <input type="number" min={0} max={1000} value={form[k] as string} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
                </label>
              ))}
            </div>
          </div>
          <label className="check"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Aktiv (für Teilnehmer sichtbar)</label>
          {err && <div className="alert error">{err}</div>}
          <div className="row"><button className="btn" onClick={save}>Speichern</button><button className="btn ghost" onClick={() => { setForm(null); setErr(""); }}>Abbrechen</button></div>
        </div>
      )}
      <div className="card table-wrap">
        <table>
          <thead><tr><th>Spiel</th><th>1.</th><th>2.</th><th>3.</th><th>Weitere</th><th>Verloren</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {games.data?.map((g) => (
              <tr key={g.id}>
                <td><strong>{g.icon} {g.name}</strong><div className="muted">{g.submissionCount} Einreichungen</div></td>
                {[g.pointsFirst, g.pointsSecond, g.pointsThird, g.pointsOther, g.pointsLoss].map((v, i) => <td key={i}>{v ?? "–"}</td>)}
                <td><span className={`pill ${g.active ? "confirmed" : "pending"}`}>{g.active ? "Aktiv" : "Inaktiv"}</span></td>
                <td>
                  <div className="row" style={{ flexWrap: "nowrap" }}>
                    <button className="btn secondary small" onClick={() => setForm(toForm(g))}>Bearbeiten</button>
                    <button className="btn ghost small" onClick={() => toggle(g)}>{g.active ? "Deaktivieren" : "Aktivieren"}</button>
                    <button className="btn ghost small" aria-label="Löschen" onClick={() => remove(g)}>🗑</button>
                  </div>
                </td>
              </tr>
            ))}
            {games.data && !games.data.length && <tr><td colSpan={8} className="muted">Noch keine Spiele angelegt.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
