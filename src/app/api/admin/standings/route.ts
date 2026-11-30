import { requireAdmin } from "@/lib/auth";
import { getStandings } from "@/lib/domain";
import { handle, json } from "@/lib/http";

export function GET() {
  return handle(async () => {
    await requireAdmin();
    return json(await getStandings());
  });
}
