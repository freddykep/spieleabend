import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db, games } from "@/lib/db";
import { recalcGame } from "@/lib/domain";
import { ApiError, body, handle, json } from "@/lib/http";
import { gameSchema } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string }> };
const idSchema = z.string().uuid();

export function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    await requireAdmin();
    const id = idSchema.parse((await params).id);
    const input = await body(req, gameSchema);
    const [g] = await db()
      .update(games)
      .set({ ...input, icon: input.icon || null })
      .where(eq(games.id, id))
      .returning();
    if (!g) throw new ApiError(404, "Spiel nicht gefunden.");
    // Bereits bestätigte Ergebnisse folgen der neuen Punktevergabe.
    await recalcGame(g);
    return json(g);
  });
}

export function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    await requireAdmin();
    const id = idSchema.parse((await params).id);
    await db().delete(games).where(eq(games.id, id));
    return json({ ok: true });
  });
}
