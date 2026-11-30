import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db, participants } from "@/lib/db";
import { ApiError, body, handle, json } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    await requireAdmin();
    const id = z.string().uuid().parse((await params).id);
    const { blocked } = await body(req, z.object({ blocked: z.boolean() }));
    const [p] = await db()
      .update(participants)
      .set({ blocked, sessionVersion: sql`${participants.sessionVersion} + 1` })
      .where(eq(participants.id, id))
      .returning({ id: participants.id });
    if (!p) throw new ApiError(404, "Teilnehmer nicht gefunden.");
    return json({ ok: true });
  });
}

export function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    await requireAdmin();
    const id = z.string().uuid().parse((await params).id);
    await db().delete(participants).where(eq(participants.id, id));
    return json({ ok: true });
  });
}
