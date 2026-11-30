import bcrypt from "bcryptjs";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { db, participants, type Participant } from "./db";
import { ApiError } from "./http";

export const PARTICIPANT_COOKIE = "mips_session";
export const ADMIN_COOKIE = "mips_admin";
const PARTICIPANT_TTL = 60 * 60 * 24 * 30; // 30 Tage
const ADMIN_TTL = 60 * 60 * 12; // 12 Stunden

function secret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET fehlt oder ist kürzer als 32 Zeichen.");
  return new TextEncoder().encode(s);
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 11);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

/** Wird gegen unbekannte Benutzer geprüft, damit die Antwortzeit nichts verrät. */
export const dummyHash = () => bcrypt.hashSync("dummy-password", 11);
let cachedDummy: string | null = null;
export const getDummyHash = () => (cachedDummy ??= dummyHash());

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

async function sign(payload: Record<string, unknown>, ttl: number) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(secret());
}

export async function startParticipantSession(p: Pick<Participant, "id" | "sessionVersion">) {
  const token = await sign({ sub: p.id, v: p.sessionVersion, role: "participant" }, PARTICIPANT_TTL);
  (await cookies()).set(PARTICIPANT_COOKIE, token, cookieOptions(PARTICIPANT_TTL));
}

export async function endParticipantSession() {
  (await cookies()).delete(PARTICIPANT_COOKIE);
}

export async function startAdminSession() {
  const token = await sign({ role: "admin" }, ADMIN_TTL);
  (await cookies()).set(ADMIN_COOKIE, token, cookieOptions(ADMIN_TTL));
}

export async function endAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

/** Aktuell angemeldeter Teilnehmer oder null (gesperrte Konten gelten als abgemeldet). */
export async function getParticipant(): Promise<Participant | null> {
  const token = (await cookies()).get(PARTICIPANT_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (payload.role !== "participant" || typeof payload.sub !== "string") return null;
    const [p] = await db().select().from(participants).where(eq(participants.id, payload.sub)).limit(1);
    if (!p || p.blocked || p.sessionVersion !== payload.v) return null;
    return p;
  } catch {
    return null;
  }
}

export async function requireParticipant(): Promise<Participant> {
  const p = await getParticipant();
  if (!p) throw new ApiError(401, "Bitte melde dich an.");
  return p;
}

export async function isAdmin(): Promise<boolean> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload.role === "admin";
  } catch {
    return false;
  }
}

export async function requireAdmin() {
  if (!(await isAdmin())) throw new ApiError(401, "Admin-Anmeldung erforderlich.");
}

/** Zeitkonstanter Vergleich des Admin-Passworts mit ADMIN_PASSWORD. */
export function checkAdminPassword(input: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** HMAC eines Reset-Codes (ohne Server-Secret nicht offline brute-forcebar). */
export function hashResetCode(participantId: string, code: string): string {
  return createHmac("sha256", secret()).update(`${participantId}:${code}`).digest("hex");
}
