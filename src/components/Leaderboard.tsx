"use client";
import { useState } from "react";
import { PLACEMENT_LABEL } from "@/lib/client";

export type PublicRow = {
  rank: number;
  username: string;
  total: number;
  played: number;
  results: { game: string; icon: string | null; placement: string; points: number }[];
};

export function Leaderboard({ rows, me }: { rows: PublicRow[]; me?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!rows.length) return <p className="muted">Noch keine Ergebnisse.</p>;
  return (
    <div className="rank-list">
      {rows.map((r) => (
        <div key={r.username}>
          <button
            className={`rank-item${r.username === me ? " me" : ""}`}
            style={{ width: "100%", textAlign: "left", cursor: "pointer", font: "inherit" }}
            onClick={() => setOpen(open === r.username ? null : r.username)}
            aria-expanded={open === r.username}
          >
            <span className={`rank-no${r.rank <= 3 ? ` r${r.rank}` : ""}`}>{r.rank}</span>
            <span>
              <strong style={{ color: "var(--wine)" }}>{r.username}</strong>
              <br />
              <span className="muted">{r.played} {r.played === 1 ? "Spiel" : "Spiele"}</span>
            </span>
            <span className="score">{r.total}</span>
          </button>
          {open === r.username && (
            <div className="card" style={{ marginTop: ".3rem", padding: ".7rem" }}>
              {r.results.length === 0 ? (
                <span className="muted">Keine bestätigten Ergebnisse.</span>
              ) : (
                r.results.map((x, i) => (
                  <div key={i} className="row between" style={{ padding: ".2rem 0" }}>
                    <span>{x.icon} {x.game} · <span className="muted">{PLACEMENT_LABEL[x.placement]}</span></span>
                    <strong className="pts">+{x.points}</strong>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
