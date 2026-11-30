import { eq } from "drizzle-orm";
import { getParticipant } from "@/lib/auth";
import { db, submissions } from "@/lib/db";
import { getSettings } from "@/lib/domain";
import { handle, json } from "@/lib/http";

export function GET() {
  return handle(async () => {
    const p = await getParticipant();
    const settings = await getSettings();
    if (!p) return json({ user: null, published: settings.published, ceremony: settings.ceremony });
    const mine = await db().select().from(submissions).where(eq(submissions.participantId, p.id));
    const points = mine.filter((s) => s.status === "confirmed").reduce((a, s) => a + (s.points ?? 0), 0);
    return json({
      user: { id: p.id, username: p.username, points },
      published: settings.published,
      ceremony: settings.ceremony,
    });
  });
}
