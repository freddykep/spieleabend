import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getSettings, setSetting } from "@/lib/domain";
import { body, handle, json } from "@/lib/http";
import { getAppUrl } from "@/lib/url";

export function GET() {
  return handle(async () => {
    await requireAdmin();
    return json({ ...(await getSettings()), appUrl: getAppUrl() });
  });
}

export function PATCH(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const input = await body(req, z.object({ published: z.boolean().optional(), ceremony: z.boolean().optional() }));
    if (input.published !== undefined) await setSetting("published", input.published);
    if (input.ceremony !== undefined) await setSetting("ceremony", input.ceremony);
    return json({ ...(await getSettings()), appUrl: getAppUrl() });
  });
}
