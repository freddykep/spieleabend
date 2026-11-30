import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function json(data: unknown, init?: number | ResponseInit) {
  const res = NextResponse.json(data, typeof init === "number" ? { status: init } : init);
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "unknown").trim();
}

export function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}

/** Einheitliche Fehlerbehandlung für Route-Handler. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ApiError) return json({ error: e.message }, e.status);
    if (e instanceof ZodError) {
      return json({ error: e.issues[0]?.message ?? "Ungültige Eingabe." }, 400);
    }
    if (e instanceof SyntaxError) return json({ error: "Ungültige Anfrage." }, 400);
    console.error("[api] Unerwarteter Fehler:", e);
    return json({ error: "Es ist ein Fehler aufgetreten. Bitte versuche es erneut." }, 500);
  }
}

export async function body<T>(req: Request, schema: { parse: (v: unknown) => T }): Promise<T> {
  return schema.parse(await req.json());
}
