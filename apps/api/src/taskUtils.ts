import type { ClickUpFolder, ClickUpTask } from "./types.js";

export function toIso(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(
    typeof value === "number" || /^\d+$/.test(String(value)) ? Number(value) : String(value),
  );
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function taskStatus(task: ClickUpTask): string {
  return typeof task.status === "string" ? task.status : task.status?.status || "Sem status";
}

export function isTaskDone(task: ClickUpTask): boolean {
  return (
    Boolean(task.date_closed) ||
    (typeof task.status !== "string" && ["done", "closed"].includes(task.status?.type || ""))
  );
}

export function localDay(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value || "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function parentFolderId(parent: ClickUpFolder["parent_folder"]): string | undefined {
  return typeof parent === "string" ? parent : parent?.id;
}

export function rootFolderId(
  folderId: string | undefined,
  folders: Map<string, ClickUpFolder>,
): string | undefined {
  const seen = new Set<string>();
  while (
    folderId &&
    folders.has(folderId) &&
    parentFolderId(folders.get(folderId)?.parent_folder)
  ) {
    if (seen.has(folderId)) return undefined;
    seen.add(folderId);
    folderId = parentFolderId(folders.get(folderId)?.parent_folder);
  }
  return folderId;
}

export const isWorkFolder = (folder: ClickUpFolder): boolean =>
  !parentFolderId(folder.parent_folder) && /^obra(?:\s|[|–-])/i.test(folder.name);

export const workNumber = (name: string): string | null =>
  name.match(/^obra\s*(?:\|\s*)?#?(\d{2,})\b/i)?.[1] || null;

/** Chave única de cliente: mesma regra no CRM e nas Obras (sem acento, caixa ou pontuação). */
export const clientKey = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
