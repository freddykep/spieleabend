import { eq } from "drizzle-orm";
import { getDummyHash, startParticipantSession, verifyPassword } from "@/lib/auth";
import { db, participants } from "@/lib/db";
import { ApiError, body, clientIp, handle, json } from "@/lib/http";
import { clearRateLimit, rateLimit } from "@/lib/ratelimit";
import { loginSchema } from "@/lib/schemas";

export function POST(req: Request) {
  return handle(async () => {
    const input = await body(req, loginSchema);
    const lower = input.username.toLocaleLowerCase("de");
    const ip = clientIp(req);
    const userKey = `login:${ip}:${lower}`;
    await rateLimit(`login-ip:${ip}`, 40, 900);
    await rateLimit(userKey, 8, 900);

    const [p] = await db().select().from(participants).where(eq(participants.usernameLower, lower)).limit(1);
    const ok = await verifyPassword(input.password, p?.passwordHash ?? getDummyHash());
    if (!p || !ok) throw new ApiError(401, "Benutzername oder Passwort ist falsch.");
    if (p.blocked) throw new ApiError(403, "Dein Konto wurde gesperrt. Bitte wende dich an den Admin.");

    await clearRateLimit(userKey);
    await startParticipantSession(p);
    return json({ id: p.id, username: p.username });
  });
}
