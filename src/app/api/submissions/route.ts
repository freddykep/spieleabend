import { and, desc, eq, gt } from "drizzle-orm";
import { requireParticipant } from "@/lib/auth";
import { db, games, submissionLog, submissions } from "@/lib/db";
import { getSettings, pointsFor } from "@/lib/domain";
import { ApiError, body, handle, json } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { submissionCreateSchema } from "@/lib/schemas";

/** Eigene Einreichungen des angemeldeten Teilnehmers. */
export function GET() {
  return handle(async () => {
    const p = await requireParticipant();
    const { published } = await getSettings();
    const rows = await db()
      .select({
        id: submissions.id,
        gameId: submissions.gameId,
        game: games.name,
        icon: games.icon,
        placement: submissions.placement,
        status: submissions.status,
        points: submissions.points,
        createdAt: submissions.createdAt,
      })
      .from(submissions)
      .innerJoin(games, eq(games.id, submissions.gameId))
      .where(eq(submissions.participantId, p.id))
      .orderBy(desc(submissions.createdAt));
    // Punkte pro Ergebnis erst nach Veröffentlichung der Rangliste ausliefern.
    return json(published ? rows : rows.map(({ points: _points, ...rest }) => rest));
  });
}

/** Neues Ergebnis einreichen: landet immer zunächst als „ausstehend“. */
export function POST(req: Request) {
  return handle(async () => {
    const p = await requireParticipant();
    await rateLimit(`submit:${p.id}`, 30, 600);
    const input = await body(req, submissionCreateSchema);

    const [game] = await db().select().from(games).where(eq(games.id, input.gameId)).limit(1);
    if (!game || !game.active) throw new ApiError(404, "Dieses Spiel ist nicht verfügbar.");
    if (pointsFor(game, input.placement) === null) {
      throw new ApiError(400, "Diese Platzierung gibt es für dieses Spiel nicht.");
    }

    // Mehrfachteilnahme ist erlaubt. Nur ein identisches Ergebnis innerhalb von 60 s
    // (versehentlicher Doppelklick) wird abgewiesen.
    const since = new Date(Date.now() - 60_000);
    const [dup] = await db()
      .select({ id: submissions.id })
      .from(submissions)
      .where(
        and(
          eq(submissions.participantId, p.id),
          eq(submissions.gameId, game.id),
          eq(submissions.placement, input.placement),
          gt(submissions.createdAt, since),
        ),
      )
      .limit(1);
    if (dup) throw new ApiError(409, "Dieses Ergebnis hast du gerade eben schon eingereicht.");

    const [s] = await db()
      .insert(submissions)
      .values({ participantId: p.id, gameId: game.id, placement: input.placement, status: "pending" })
      .returning();
    await db().insert(submissionLog).values({
      submissionId: s.id,
      action: "submitted",
      actor: `participant:${p.id}`,
      after: { placement: s.placement, status: s.status, gameId: s.gameId },
    });
    return json({ id: s.id, status: s.status }, 201);
  });
}
