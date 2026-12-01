import { eq, inArray } from "drizzle-orm";
import { db, games, participants, settings, submissions, type Game, type Placement } from "./db";

export const PLACEMENT_LABEL: Record<Placement, string> = {
  first: "Platz 1",
  second: "Platz 2",
  third: "Platz 3",
  other: "Weitere Platzierung",
  loss: "Verloren",
};

const FIELD: Record<Placement, keyof Game> = {
  first: "pointsFirst",
  second: "pointsSecond",
  third: "pointsThird",
  other: "pointsOther",
  loss: "pointsLoss",
};

/** Punkte für eine Platzierung laut Spielkonfiguration; null = nicht angeboten. */
export function pointsFor(game: Game, placement: Placement): number | null {
  const v = game[FIELD[placement]];
  return typeof v === "number" ? v : null;
}

export function offeredPlacements(game: Game): Placement[] {
  return (Object.keys(FIELD) as Placement[]).filter((p) => pointsFor(game, p) !== null);
}

// ── Einstellungen ───────────────────────────────────────────────
export async function getSettings() {
  const rows = await db().select().from(settings);
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return { published: map.get("published") === "true", ceremony: map.get("ceremony") === "true" };
}

export async function setSetting(key: "published" | "ceremony", value: boolean) {
  await db()
    .insert(settings)
    .values({ key, value: String(value) })
    .onConflictDoUpdate({ target: settings.key, set: { value: String(value) } });
}

// ── Wertung ─────────────────────────────────────────────────────
export type Standing = {
  rank: number;
  id: string;
  username: string;
  blocked: boolean;
  total: number;
  played: number;
  pending: number;
  rejected: number;
  results: { gameId: string; game: string; icon: string | null; placement: Placement; points: number }[];
};

/** Berechnet die Rangliste ausschließlich aus bestätigten Ergebnissen (Standardwettbewerbsrang). */
export async function getStandings(): Promise<Standing[]> {
  const [ps, gs, subs] = await Promise.all([
    db().select().from(participants),
    db().select().from(games),
    db().select().from(submissions),
  ]);
  const gameById = new Map(gs.map((g) => [g.id, g]));
  const rows: Standing[] = ps.map((p) => ({
    rank: 0,
    id: p.id,
    username: p.username,
    blocked: p.blocked,
    total: 0,
    played: 0,
    pending: 0,
    rejected: 0,
    results: [],
  }));
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const s of subs) {
    const row = byId.get(s.participantId);
    if (!row) continue;
    if (s.status === "pending") row.pending++;
    else if (s.status === "rejected") row.rejected++;
    else {
      const g = gameById.get(s.gameId);
      const pts = s.points ?? 0;
      row.total += pts;
      row.played++;
      row.results.push({
        gameId: s.gameId,
        game: g?.name ?? "—",
        icon: g?.icon ?? null,
        placement: s.placement,
        points: pts,
      });
    }
  }
  rows.sort((a, b) => b.total - a.total || b.played - a.played || a.username.localeCompare(b.username, "de"));
  let prev: Standing | null = null;
  rows.forEach((r, i) => {
    r.rank = prev && prev.total === r.total ? prev.rank : i + 1;
    prev = r;
  });
  return rows;
}

/** Öffentliche Sicht: keine gesperrten Teilnehmer, keine internen Zähler. */
export async function getPublicStandings() {
  const all = (await getStandings()).filter((r) => !r.blocked);
  // Rang neu berechnen ohne gesperrte
  let prev: Standing | null = null;
  all.forEach((r, i) => {
    r.rank = prev && prev.total === r.total ? prev.rank : i + 1;
    prev = r;
  });
  return all.map(({ rank, username, total, played, results }) => ({
    rank,
    username,
    total,
    played,
    // Nur über /api/leaderboard (nach Veröffentlichung) bzw. Siegerehrung erreichbar.
    results: results.map((x) => ({ game: x.game, icon: x.icon, placement: x.placement, points: x.points })),
  }));
}

/** Neuberechnung der Punkte aller bestätigten Ergebnisse eines Spiels nach Konfigurationsänderung. */
export async function recalcGame(game: Game) {
  const subs = await db().select().from(submissions).where(eq(submissions.gameId, game.id));
  const confirmed = subs.filter((s) => s.status === "confirmed");
  for (const placement of ["first", "second", "third", "other", "loss"] as Placement[]) {
    const ids = confirmed.filter((s) => s.placement === placement).map((s) => s.id);
    if (!ids.length) continue;
    await db()
      .update(submissions)
      .set({ points: pointsFor(game, placement) ?? 0 })
      .where(inArray(submissions.id, ids));
  }
}
