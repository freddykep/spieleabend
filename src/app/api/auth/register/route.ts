import { eq } from "drizzle-orm";
import { hashPassword, startParticipantSession } from "@/lib/auth";
import { db, participants } from "@/lib/db";
import { ApiError, body, clientIp, handle, isUniqueViolation, json } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { registerSchema } from "@/lib/schemas";

const TAKEN = "Dieser Benutzername ist bereits vergeben. Bitte wähle einen anderen.";

export function POST(req: Request) {
  return handle(async () => {
    await rateLimit(`register:${clientIp(req)}`, 10, 900);
    const input = await body(req, registerSchema);
    const lower = input.username.toLocaleLowerCase("de");

    const [existing] = await db()
      .select({ id: participants.id })
      .from(participants)
      .where(eq(participants.usernameLower, lower))
      .limit(1);
    if (existing) throw new ApiError(409, TAKEN);

    try {
      const [p] = await db()
        .insert(participants)
        .values({
          username: input.username,
          usernameLower: lower,
          passwordHash: await hashPassword(input.password),
        })
        .returning();
      await startParticipantSession(p);
      return json({ id: p.id, username: p.username }, 201);
    } catch (e) {
      if (isUniqueViolation(e)) throw new ApiError(409, TAKEN);
      throw e;
    }
  });
}
