import { asc, count, eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { db, games, submissions } from "@/lib/db";
import { body, handle, json } from "@/lib/http";
import { gameSchema } from "@/lib/schemas";

export function GET() {
  return handle(async () => {
    await requireAdmin();
    const rows = await db()
      .select({ game: games, submissionCount: count(submissions.id) })
      .from(games)
      .leftJoin(submissions, eq(submissions.gameId, games.id))
      .groupBy(games.id)
      .orderBy(asc(games.sortOrder), asc(games.name));
    return json(rows.map((r) => ({ ...r.game, submissionCount: r.submissionCount })));
  });
}

export function POST(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const input = await body(req, gameSchema);
    const [g] = await db()
      .insert(games)
      .values({ ...input, icon: input.icon || null })
      .returning();
    return json(g, 201);
  });
}
