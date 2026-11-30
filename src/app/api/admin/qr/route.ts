import QRCode from "qrcode";
import { requireAdmin } from "@/lib/auth";
import { ApiError, handle } from "@/lib/http";
import { getAppUrl } from "@/lib/url";

/** QR-Code zur Produktions-URL. ?format=png für Download, sonst SVG. */
export function GET(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const url = getAppUrl();
    if (!url) throw new ApiError(409, "APP_URL ist nicht konfiguriert (Produktions-URL erforderlich).");
    const opts = { margin: 2, errorCorrectionLevel: "M" as const, color: { dark: "#5A0037", light: "#FFFFFF" } };
    if (new URL(req.url).searchParams.get("format") === "png") {
      const buf = await QRCode.toBuffer(url, { ...opts, width: 1024 });
      return new Response(new Uint8Array(buf), {
        headers: { "Content-Type": "image/png", "Content-Disposition": 'attachment; filename="mips-tp2-qr.png"', "Cache-Control": "no-store" },
      });
    }
    const svg = await QRCode.toString(url, { ...opts, type: "svg" });
    return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" } });
  });
}
