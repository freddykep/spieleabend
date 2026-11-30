import { z } from "zod";
import { checkAdminPassword, endAdminSession, isAdmin, startAdminSession } from "@/lib/auth";
import { ApiError, body, clientIp, handle, json } from "@/lib/http";
import { clearRateLimit, rateLimit } from "@/lib/ratelimit";

export function GET() {
  return handle(async () => json({ admin: await isAdmin() }));
}

export function POST(req: Request) {
  return handle(async () => {
    const key = `admin-login:${clientIp(req)}`;
    await rateLimit(key, 6, 900);
    const { password } = await body(req, z.object({ password: z.string().min(1, "Bitte gib das Passwort ein.") }));
    if (!checkAdminPassword(password)) throw new ApiError(401, "Das Admin-Passwort ist falsch.");
    await clearRateLimit(key);
    await startAdminSession();
    return json({ ok: true });
  });
}

export function DELETE() {
  return handle(async () => {
    await endAdminSession();
    return json({ ok: true });
  });
}
