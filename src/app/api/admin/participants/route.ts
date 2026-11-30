import { requireAdmin } from "@/lib/auth";
import { db, participants } from "@/lib/db";
import { getStandings } from "@/lib/domain";
import { handle, json } from "@/lib/http";

export function GET() {
  return handle(async () => {
    await requireAdmin();
    const [rows, standings] = await Promise.all([db().select().from(participants), getStandings()]);
    const stat = new Map(standings.map((s) => [s.id, s]));
    return json(
      rows
        .map((p) => ({
          id: p.id,
          username: p.username,
          blocked: p.blocked,
          createdAt: p.createdAt,
          total: stat.get(p.id)?.total ?? 0,
          played: stat.get(p.id)?.played ?? 0,
        }))
        .sort((a, b) => a.username.localeCompare(b.username, "de")),
    );
  });
}
