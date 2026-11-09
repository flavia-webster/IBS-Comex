import { normalize } from "./normalize.js";
import { toIso } from "./taskUtils.js";
import type { Client, ClientsSnapshot, ClickUpTask, CountrySummary, SourceData } from "./types.js";

const fold = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const countryNames: Record<string, string> = {
  argentina: "Argentina",
  australia: "Austrália",
  bolivia: "Bolívia",
  brasil: "Brasil",
  colombia: "Colômbia",
  "costa rica": "Costa Rica",
  "costas rica": "Costa Rica",
  equador: "Equador",
  guatemala: "Guatemala",
  honduras: "Honduras",
  india: "Índia",
  mexico: "México",
  nicaragua: "Nicarágua",
  panama: "Panamá",
  paraguai: "Paraguai",
  peru: "Peru",
  "rep dominicana": "República Dominicana",
  "republica dominicana": "República Dominicana",
  tailandia: "Tailândia",
  uruguai: "Uruguai",
  vietnam: "Vietnã",
  "africa do sul": "África do Sul",
};

function fieldText(task: ClickUpTask, name: string): string | null {
  const item = task.custom_fields?.find((field) => fold(field.name) === fold(name));
  const value = item?.value;
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" && typeof value !== "number") return null;
  const option = item?.type_config?.options?.find(
    (entry) => entry.id === String(value) || String(entry.orderindex) === String(value),
  );
  return (option?.name || option?.label || String(value)).trim() || null;
}

function canonicalCountry(value: string | null): string | null {
  if (!value) return null;
  const key = fold(value);
  return countryNames[key] || value.trim();
}

export function buildClientsSnapshot(
  data: SourceData,
  source: ClientsSnapshot["source"],
  now = new Date(),
): ClientsSnapshot {
  const crmIds = new Set(
    (data.spaces || []).filter((space) => fold(space.name) === "crm").map((space) => space.id),
  );
  const clients = new Map<string, Client>();
  const segments = new Map<string, Set<string>>();
  const countries = new Map<string, Map<string, number>>();

  for (const task of data.tasks) {
    if (fold(task.space?.name || "") !== "crm" && !crmIds.has(task.space?.id || "")) continue;
    const listName = fold(task.list?.name || "");
    if (listName !== "negociacoes" && listName !== "contatos") continue;
    const name = fieldText(task, "Empresa");
    if (!name) continue;
    const id = fold(name);
    if (!id) continue;
    const client = clients.get(id) || {
      id,
      name,
      country: null,
      segments: [],
      deals: 0,
      contacts: 0,
      records: 0,
      lastContactAt: null,
      works: [],
    };
    client.records++;
    if (listName === "negociacoes") client.deals++;
    if (listName === "contatos") client.contacts++;
    const country = canonicalCountry(fieldText(task, "País"));
    if (country) {
      const tally = countries.get(id) || new Map<string, number>();
      tally.set(country, (tally.get(country) || 0) + 1);
      countries.set(id, tally);
    }
    const segment = fieldText(task, "Segmento");
    if (segment) {
      const values = segments.get(id) || new Set<string>();
      values.add(segment);
      segments.set(id, values);
    }
    const lastContact = toIso(fieldText(task, "Data do último contato"));
    if (lastContact && (!client.lastContactAt || lastContact > client.lastContactAt))
      client.lastContactAt = lastContact;
    clients.set(id, client);
  }

  for (const client of clients.values()) {
    const countryTally = countries.get(client.id);
    client.country = countryTally
      ? [...countryTally].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] || null
      : null;
    client.segments = [...(segments.get(client.id) || [])].sort((a, b) =>
      a.localeCompare(b, "pt-BR"),
    );
  }

  for (const work of normalize(data)) {
    if (!work.client) continue;
    const client = clients.get(fold(work.client));
    if (client)
      client.works.push({
        id: work.id,
        number: work.number,
        name: work.name,
        phase: work.phase,
      });
  }

  const countryMap = new Map<string, CountrySummary>();
  for (const client of clients.values()) {
    if (!client.country) continue;
    const country = countryMap.get(client.country) || {
      name: client.country,
      clients: 0,
      deals: 0,
      contacts: 0,
      works: 0,
    };
    country.clients++;
    country.deals += client.deals;
    country.contacts += client.contacts;
    country.works += client.works.length;
    countryMap.set(country.name, country);
  }
  const sortedClients = [...clients.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return {
    source,
    fetchedAt: now.toISOString(),
    stale: false,
    error: null,
    clients: sortedClients,
    countries: [...countryMap.values()].sort(
      (a, b) => b.clients - a.clients || a.name.localeCompare(b.name, "pt-BR"),
    ),
    summary: {
      totalClients: sortedClients.length,
      countries: countryMap.size,
      withoutCountry: sortedClients.filter((client) => !client.country).length,
      records: sortedClients.reduce((sum, client) => sum + client.records, 0),
      linkedWorks: sortedClients.reduce((sum, client) => sum + client.works.length, 0),
    },
  };
}
