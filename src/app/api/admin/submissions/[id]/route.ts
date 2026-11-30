import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db, games, submissionLog, submissions } from "@/lib/db";
import { pointsFor } from "@/lib/domain";
import { ApiError, body, handle, isUniqueViolation, json } from "@/lib/http";
import { submissionPatchSchema } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string }> };

const snapshot = (s: { placement: string; status: string; points: number | null; gameId: string; participantId: string }) => ({
  placement: s.placement,
  status: s.status,
  points: s.points,
  gameId: s.gameId,
  participantId: s.participantId,
});

/** Prüfen/Korrigieren: Status, Platzierung, Spiel oder Teilnehmer ändern. Punkte werden serverseitig berechnet. */
export function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    await requireAdmin();
    const id = z.string().uuid().parse((await params).id);
    const input = await body(req, submissionPatchSchema);

    const [old] = await db().select().from(submissions).where(eq(submissions.id, id)).limit(1);
    if (!old) throw new ApiError(404, "Einreichung nicht gefunden.");

    const next = {
      status: input.status ?? old.status,
      placement: input.placement ?? old.placement,
      gameId: input.gameId ?? old.gameId,
      participantId: input.participantId ?? old.participantId,
    };
    const [game] = await db().select().from(games).where(eq(games.id, next.gameId)).limit(1);
    if (!game) throw new ApiError(404, "Spiel nicht gefunden.");
    const pts = pointsFor(game, next.placement);
    if (pts === null) throw new ApiError(400, "Diese Platzierung gibt es für dieses Spiel nicht.");

    try {
      const [updated] = await db()
        .update(submissions)
        .set({
          ...next,
          points: next.status === "confirmed" ? pts : null,
          reviewedAt: next.status === "pending" ? null : new Date(),
        })
        .where(eq(submissions.id, id))
        .returning();
      await db().insert(submissionLog).values({
        submissionId: id,
        action: input.status && input.status !== old.status ? `status:${input.status}` : "edited",
        actor: "admin",
        before: snapshot(old),
        after: snapshot(updated),
      });
      return json(updated);
    } catch (e) {
      if (isUniqueViolation(e)) {
        throw new ApiError(409, "Für diese Kombination aus Teilnehmer und Spiel gibt es bereits ein Ergebnis.");
      }
      throw e;
    }
  });
}

export function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    await requireAdmin();
    const id = z.string().uuid().parse((await params).id);
    const [old] = await db().select().from(submissions).where(eq(submissions.id, id)).limit(1);
    if (!old) throw new ApiError(404, "Einreichung nicht gefunden.");
    await db().insert(submissionLog).values({ submissionId: id, action: "deleted", actor: "admin", before: snapshot(old) });
    await db().delete(submissions).where(eq(submissions.id, id));
    return json({ ok: true });
  });
}
