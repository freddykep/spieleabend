"use client";
import confetti from "canvas-confetti";
import { useEffect, useRef } from "react";
import { Logo } from "@/components/Logo";
import { useApi } from "@/lib/client";

type Row = { rank: number; username: string; total: number; played: number };

export default function Ceremony() {
  const { data, error, loading } = useApi<{ preview: boolean; standings: Row[] }>("/api/ceremony", 10000);
  const fired = useRef(false);
  const rows = data?.standings ?? [];
  const winners = rows.filter((r) => r.rank === 1);
  const hasWinner = winners.length > 0 && winners[0].total > 0;

  useEffect(() => {
    if (!hasWinner || fired.current) return;
    fired.current = true;
    const t = setTimeout(() => {
      const end = Date.now() + 4000;
      (function frame() {
        confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0, y: 0.7 }, colors: ["#EB002D", "#FFE1E2", "#F5C542", "#7896BE"] });
        confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1, y: 0.7 }, colors: ["#EB002D", "#FFE1E2", "#F5C542", "#7896BE"] });
        if (Date.now() < end) requestAnimationFrame(frame);
      })();
    }, 2000);
    return () => clearTimeout(t);
  }, [hasWinner]);

  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }

  if (loading) return <div className="stage" />;
  if (error) {
    return (
      <div className="stage" style={{ justifyContent: "center", textAlign: "center" }}>
        <Logo variant="winner" tone="dark" height={60} />
        <h2 style={{ color: "#fff", marginTop: "2rem" }}>{error.message}</h2>
      </div>
    );
  }

  const byRank = (n: number) => rows.filter((r) => r.rank === n);
  const podium: [string, Row[]][] = [["p2", byRank(2)], ["p1", byRank(1)], ["p3", byRank(3)]];

  return (
    <div className="stage">
      <button className="btn ghost small no-print" onClick={fullscreen} style={{ position: "absolute", top: 12, right: 12, color: "#fff", borderColor: "rgba(255,255,255,.4)" }}>⛶ Vollbild</button>
      <Logo variant="winner" tone="dark" height={56} />
      {data?.preview && <div className="alert" style={{ background: "rgba(255,255,255,.15)", marginTop: "1rem" }}>Vorschau – für Teilnehmer noch nicht freigegeben</div>}
      <h1 style={{ marginTop: "1.5rem", fontSize: "clamp(1.6rem,4vw,3rem)" }}>Die Siegerehrung</h1>
      {!rows.length ? <p>Noch keine Ergebnisse.</p> : (
        <>
          <div className="podium">
            {podium.map(([cls, rs]) => rs.length > 0 && (
              <div key={cls} className={`pod ${cls}`}>
                {cls === "p1" && <div className="crown">👑</div>}
                {rs.map((r) => (<div key={r.username}><div className="name">{r.username}</div><div className="pts">{r.total} Punkte</div></div>))}
                <div className="block">{cls.slice(1)}</div>
              </div>
            ))}
          </div>
          {rows.filter((r) => r.rank > 3).length > 0 && (
            <div className="others">
              {rows.filter((r) => r.rank > 3).map((r) => <div key={r.username}><span>{r.rank}. {r.username}</span><strong>{r.total}</strong></div>)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
