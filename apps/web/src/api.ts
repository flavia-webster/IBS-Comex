import type { ClientsSnapshot, Dashboard, TeamSnapshot } from "./types";

const base = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

async function load<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${base}${path}`, { signal, cache: "no-store" });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `API indisponível (${response.status})`);
  }
  return response.json() as Promise<T>;
}

export const loadDashboard = (signal?: AbortSignal) => load<Dashboard>("/api/dashboard", signal);
export const loadTeam = (signal?: AbortSignal) => load<TeamSnapshot>("/api/team", signal);
export const loadClients = (signal?: AbortSignal) => load<ClientsSnapshot>("/api/clients", signal);
