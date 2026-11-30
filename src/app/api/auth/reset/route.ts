import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { hashPassword, hashResetCode, startParticipantSession } from "@/lib/auth";
import { db, participants, resetCodes } from "@/lib/db";
import { ApiError, body, clientIp, handle, json } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { resetSchema } from "@/lib/schemas";
import { timingSafeEqual } from "node:crypto";

const MAX_ATTEMPTS = 5;
const INVALID = "Der Code ist ungültig oder abgelaufen. Bitte frage den Admin nach einem neuen Code.";

/** Teilnehmer löst einen vom Admin ausgestellten Einmalcode ein und setzt ein neues Passwort. */
export function POST(req: Request) {
  return handle(async () => {
    const ip = clientIp(req);
    await rateLimit(`reset-ip:${ip}`, 20, 900);
    const input = await body(req, resetSchema);
    const lower = input.username.toLocaleLowerCase("de");
    await rateLimit(`reset:${lower}`, 10, 900);

    const [p] = await db().select().from(participants).where(eq(participants.usernameLower, lower)).limit(1);
    if (!p) throw new ApiError(400, INVALID);

    const [rc] = await db()
      .select()
      .from(resetCodes)
      .where(and(eq(resetCodes.participantId, p.id), isNull(resetCodes.usedAt)))
      .orderBy(desc(resetCodes.createdAt))
      .limit(1);
    if (!rc || rc.expiresAt.getTime() < Date.now() || rc.attempts >= MAX_ATTEMPTS) {
      throw new ApiError(400, INVALID);
    }

    const given = Buffer.from(hashResetCode(p.id, input.code));
    const expected = Buffer.from(rc.codeHash);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      await db()
        .update(resetCodes)
        .set({ attempts: sql`${resetCodes.attempts} + 1` })
        .where(eq(resetCodes.id, rc.id));
      throw new ApiError(400, "Der Code ist nicht korrekt.");
    }

    // Atomar einlösen: nur wenn der Code noch unbenutzt ist (verhindert Doppelverwendung).
    const used = await db()
      .update(resetCodes)
      .set({ usedAt: new Date() })
      .where(and(eq(resetCodes.id, rc.id), isNull(resetCodes.usedAt)))
      .returning({ id: resetCodes.id });
    if (!used.length) throw new ApiError(400, INVALID);

    const [updated] = await db()
      .update(participants)
      .set({
        passwordHash: await hashPassword(input.password),
        sessionVersion: sql`${participants.sessionVersion} + 1`,
      })
      .where(eq(participants.id, p.id))
      .returning();
    if (updated.blocked) throw new ApiError(403, "Dein Konto wurde gesperrt.");
    await startParticipantSession(updated);
    return json({ ok: true, username: updated.username });
  });
}
