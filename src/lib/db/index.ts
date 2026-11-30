import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

let instance: ReturnType<typeof create> | null = null;

function create() {
  const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (!url) throw new Error("DATABASE_URL ist nicht gesetzt.");
  // Nur für lokale Entwicklung/Tests mit einem Neon-HTTP-Proxy (z. B. local-neon-http-proxy).
  if (process.env.NEON_HTTP_ENDPOINT && process.env.NODE_ENV !== "production") {
    neonConfig.fetchEndpoint = process.env.NEON_HTTP_ENDPOINT;
  }
  return drizzle(neon(url), { schema });
}

/** Lazy, damit der Build ohne Datenbank-URL funktioniert. */
export function db() {
  return (instance ??= create());
}

export * from "./schema";
