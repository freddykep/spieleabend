import { eq, sql } from "drizzle-orm";
import { db, rateLimits } from "./db";
import { ApiError } from "./http";

/** Zählt einen Versuch im Fenster und wirft 429, wenn das Limit überschritten ist. */
export async function rateLimit(key: string, max: number, windowSec: number) {
  const now = new Date().toISOString();
  const cutoff = new Date(Date.now() - windowSec * 1000).toISOString();
  const expired = sql`${rateLimits.windowStart} < ${cutoff}::timestamptz`;
  const [row] = await db()
    .insert(rateLimits)
    .values({ key, count: 1, windowStart: new Date() })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${expired} THEN 1 ELSE ${rateLimits.count} + 1 END`,
        windowStart: sql`CASE WHEN ${expired} THEN ${now}::timestamptz ELSE ${rateLimits.windowStart} END`,
      },
    })
    .returning();
  if (row.count > max) {
    throw new ApiError(429, "Zu viele Versuche. Bitte warte einige Minuten und versuche es erneut.");
  }
}

export async function clearRateLimit(key: string) {
  await db().delete(rateLimits).where(eq(rateLimits.key, key));
}
