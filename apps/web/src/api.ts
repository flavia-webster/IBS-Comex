import type { Dashboard } from "./types";

const base = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export async function loadDashboard(signal?: AbortSignal): Promise<Dashboard> {
  const response = await fetch(`${base}/api/dashboard`, { signal, cache: "no-store" });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `API indisponível (${response.status})`);
  }
  return response.json() as Promise<Dashboard>;
}
