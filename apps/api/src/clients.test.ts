import { describe, expect, it } from "vitest";
import { buildClientsSnapshot } from "./clients.js";
import { normalize } from "./normalize.js";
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
      outsideCrm: 0,
      worksWithoutClient: 0,
    });
    expect(result.countries).toMatchObject([
      { name: "Colômbia", clients: 1, deals: 2, contacts: 1, works: 1 },
      { name: "Guatemala", clients: 1, deals: 0, contacts: 1, works: 0 },
    ]);
    expect(result.clients.find((client) => client.name === "AGROILECOM")?.works[0]?.id).toBe(
      "folder",
    );
  });

  it("liga cliente e Obras nos dois sentidos e mostra empresa de Obra fora do CRM", () => {
    const work = (id: string, number: string, company: string | null): ClickUpTask => ({
      id: `task-${id}`,
      name: `${number} - Obra`,
      space: { id: "obras" },
      folder: { id },
      list: { id: "main", name: "Acompanhamento da Obra" },
      status: { status: "em cotação", type: "custom" },
      custom_fields: company ? [{ name: "Empresa", value: company }] : [],
    });
    const data: SourceData = {
      spaces: [{ id: "crm", name: "CRM" }],
      folders: [
        { id: "o1", name: "Obra 20260101 | A" },
        { id: "o2", name: "Obra 20260102 | B" },
        { id: "o3", name: "Obra 20260103 | C" },
        { id: "o4", name: "Obra 20260104 | D" },
      ],
      tasks: [
        crmTask("deal", "Negociações", "Construtora Ávila", "Peru"),
        work("o1", "20260101", "CONSTRUTORA AVILA"),
        work("o2", "20260102", "Construtora Ávila."),
        work("o3", "20260103", "Nova Empresa"),
        work("o4", "20260104", null),
      ],
    };
    const result = buildClientsSnapshot(data, "clickup");
    const avila = result.clients.find((client) => client.id === "construtora avila");
    expect(avila?.inCrm).toBe(true);
    expect(avila?.works.map((item) => item.id)).toEqual(["o2", "o1"]);
    const outside = result.clients.find((client) => client.name === "Nova Empresa");
    expect(outside).toMatchObject({ inCrm: false, records: 0 });
    expect(outside?.works.map((item) => item.id)).toEqual(["o3"]);
    expect(result.summary).toMatchObject({
      totalClients: 1,
      outsideCrm: 1,
      linkedWorks: 3,
      worksWithoutClient: 1,
    });
    // Caminho inverso: cada Obra aponta para o mesmo id de cliente usado na lista.
    const works = normalize(data);
    expect(works.find((item) => item.id === "o1")?.clientId).toBe("construtora avila");
    expect(works.find((item) => item.id === "o4")?.clientId).toBeNull();
  });
});
