import { isAdmin } from "@/lib/auth";
import { getPublicStandings, getSettings } from "@/lib/domain";
import { ApiError, handle, json } from "@/lib/http";

/** Daten für die Siegerehrung; erst nach Freigabe (oder als Vorschau für den Admin). */
export function GET() {
  return handle(async () => {
    const admin = await isAdmin();
    const { ceremony } = await getSettings();
    if (!ceremony && !admin) throw new ApiError(403, "Die Siegerehrung ist noch nicht freigegeben.");
    const standings = await getPublicStandings();
    return json({ preview: !ceremony, standings: standings.slice(0, 10).map(({ rank, username, total, played }) => ({ rank, username, total, played })) });
  });
}
