import { desc, eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { db, games, participants, submissions } from "@/lib/db";
import { handle, json } from "@/lib/http";

export function GET() {
  return handle(async () => {
    await requireAdmin();
    const rows = await db()
      .select({
        id: submissions.id,
        participantId: submissions.participantId,
        username: participants.username,
        gameId: submissions.gameId,
        game: games.name,
        placement: submissions.placement,
        status: submissions.status,
        points: submissions.points,
        createdAt: submissions.createdAt,
        reviewedAt: submissions.reviewedAt,
      })
      .from(submissions)
      .innerJoin(participants, eq(participants.id, submissions.participantId))
      .innerJoin(games, eq(games.id, submissions.gameId))
      .orderBy(desc(submissions.createdAt));
    return json(rows);
  });
}
