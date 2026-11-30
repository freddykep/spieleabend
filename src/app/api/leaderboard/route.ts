import { isAdmin, requireParticipant } from "@/lib/auth";
import { getPublicStandings, getSettings } from "@/lib/domain";
import { ApiError, handle, json } from "@/lib/http";

/** Öffentliche Rangliste: nur für angemeldete Teilnehmer und nur nach Veröffentlichung durch den Admin. */
export function GET() {
  return handle(async () => {
    const admin = await isAdmin();
    if (!admin) await requireParticipant();
    const { published } = await getSettings();
    if (!published && !admin) throw new ApiError(403, "Die Rangliste wurde noch nicht veröffentlicht.");
    return json(await getPublicStandings());
  });
}
