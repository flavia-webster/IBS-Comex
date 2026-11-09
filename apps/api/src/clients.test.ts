import { describe, expect, it } from "vitest";
import { buildClientsSnapshot } from "./clients.js";
import type { ClickUpTask, SourceData } from "./types.js";

const crmTask = (id: string, list: string, company: string, country: string): ClickUpTask => ({
  id,
  name: `Registro ${id}`,
  space: { id: "crm" },
  list: { id: list, name: list },
  custom_fields: [
    { name: "Empresa", value: company },
    { name: "País", value: country },
  ],
});

describe("clientes e países", () => {
  it("conta empresas únicas, padroniza países e vincula apenas Obras com Empresa explícita", () => {
    const data: SourceData = {
      spaces: [
        { id: "crm", name: "CRM" },
        { id: "obras", name: "OBRAS" },
      ],
      folders: [{ id: "folder", name: "Obra 20260296 | Cotação" }],
      tasks: [
        crmTask("deal-1", "Negociações", "AGROILECOM", "Colombia"),
        crmTask("deal-2", "Negociações", "Agroilecom", "COLÔMBIA"),
        crmTask("contact", "Contatos", "AGROILECOM", " "),
        crmTask("other", "Contatos", "SIMCA", "GUATEMALA"),
        crmTask("unknown", "Contatos", "Boreal", ""),
        crmTask("ignored", "Documentos", "Outro", "Mexico"),
        {
          id: "work",
          name: "20260296 - AGROILECOM",
          space: { id: "obras" },
          folder: { id: "folder" },
          list: { id: "main", name: "Acompanhamento da Obra" },
          status: { status: "em cotação", type: "custom" },
          custom_fields: [{ name: "Empresa", value: "AGROILECOM" }],
        },
      ],
    };
    const result = buildClientsSnapshot(data, "clickup", new Date("2026-11-09T12:00:00Z"));
    expect(result.summary).toEqual({
      totalClients: 3,
      countries: 2,
      withoutCountry: 1,
      records: 5,
      linkedWorks: 1,
    });
    expect(result.countries).toMatchObject([
      { name: "Colômbia", clients: 1, deals: 2, contacts: 1, works: 1 },
      { name: "Guatemala", clients: 1, deals: 0, contacts: 1, works: 0 },
    ]);
    expect(result.clients.find((client) => client.name === "AGROILECOM")?.works[0]?.id).toBe(
      "folder",
    );
  });
});
