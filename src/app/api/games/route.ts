import { asc, eq } from "drizzle-orm";
import { requireParticipant } from "@/lib/auth";
import { db, games } from "@/lib/db";
import { offeredPlacements, PLACEMENT_LABEL } from "@/lib/domain";
import { handle, json } from "@/lib/http";

export function GET() {
  return handle(async () => {
    await requireParticipant();
    const rows = await db().select().from(games).where(eq(games.active, true)).orderBy(asc(games.sortOrder), asc(games.name));
    return json(
      rows.map((g) => ({
        id: g.id,
        name: g.name,
        description: g.description,
        icon: g.icon,
        // Bewusst ohne Punktewerte: Teilnehmer sehen nicht, was welche Platzierung wert ist.
        options: offeredPlacements(g).map((p) => ({ placement: p, label: PLACEMENT_LABEL[p] })),
      })),
    );
  });
}
