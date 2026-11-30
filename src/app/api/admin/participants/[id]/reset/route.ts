import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { hashResetCode, requireAdmin } from "@/lib/auth";
import { db, participants, resetCodes } from "@/lib/db";
import { ApiError, handle, json } from "@/lib/http";

const TTL_MS = 15 * 60 * 1000;

/** Erzeugt einen 6-stelligen Einmalcode (15 Min. gültig). Er wird nur hier einmalig im Klartext zurückgegeben. */
export function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireAdmin();
    const id = z.string().uuid().parse((await params).id);
    const [p] = await db().select().from(participants).where(eq(participants.id, id)).limit(1);
    if (!p) throw new ApiError(404, "Teilnehmer nicht gefunden.");

    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await db().delete(resetCodes).where(eq(resetCodes.participantId, id)); // ältere Codes ungültig machen
    const expiresAt = new Date(Date.now() + TTL_MS);
    await db().insert(resetCodes).values({ participantId: id, codeHash: hashResetCode(id, code), expiresAt });
    return json({ code, username: p.username, expiresAt });
  });
}
