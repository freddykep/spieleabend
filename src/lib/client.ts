"use client";
import { useCallback, useEffect, useState } from "react";

export async function api<T = unknown>(url: string, method = "GET", data?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: data !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: data !== undefined ? JSON.stringify(data) : undefined,
    cache: "no-store",
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(payload?.error ?? "Es ist ein Fehler aufgetreten.") as Error & { status: number };
    err.status = res.status;
    throw err;
  }
  return payload as T;
}

/** Lädt Daten, optional mit Polling. */
export function useApi<T>(url: string | null, pollMs = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<(Error & { status?: number }) | null>(null);
  const [loading, setLoading] = useState(url !== null);

  const reload = useCallback(async () => {
    if (!url) return;
    try {
      setData(await api<T>(url));
      setError(null);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    const first = setTimeout(() => void reload(), 0);
    const t = pollMs ? setInterval(() => { if (!document.hidden) void reload(); }, pollMs) : undefined;
    return () => { clearTimeout(first); if (t) clearInterval(t); };
  }, [reload, pollMs]);

  return { data, error, loading, reload, setData };
}

export const PLACEMENT_LABEL: Record<string, string> = {
  first: "Platz 1", second: "Platz 2", third: "Platz 3", other: "Weitere Platzierung", loss: "Verloren",
};
export const STATUS_LABEL: Record<string, string> = { pending: "Ausstehend", confirmed: "Bestätigt", rejected: "Abgelehnt" };
