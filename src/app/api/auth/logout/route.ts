import { endParticipantSession } from "@/lib/auth";
import { handle, json } from "@/lib/http";

export function POST() {
  return handle(async () => {
    await endParticipantSession();
    return json({ ok: true });
  });
}
