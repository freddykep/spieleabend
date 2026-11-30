/** Produktions-URL der App (für Teilnahme-Link und QR-Code); nie eine lokale Adresse. */
export function getAppUrl(): string | null {
  const explicit = process.env.APP_URL?.trim();
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const raw = explicit || (vercel ? `https://${vercel}` : "");
  if (!raw) return null;
  const url = /^https?:\/\//.test(raw) ? raw : `https://${raw}`;
  if (/^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(url)) return null;
  return url.replace(/\/+$/, "");
}
