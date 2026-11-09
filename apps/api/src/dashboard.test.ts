import { describe, expect, it } from "vitest";
import { buildDashboard } from "./dashboard.js";
import { normalize } from "./normalize.js";
import type { SourceData } from "./types.js";

describe("leitura IBS", () => {
  const raw: SourceData = {
    folders: [
      { id: "1", name: "Obra 272 | MALCA" },
      { id: "2", name: "Obra 273 | CLIENTE" },
    ],
    tasks: [
      {
        id: "main",
        name: "Obra 272",
        folder: { id: "1" },
        list: { id: "l1", name: "Acompanhamento da Obra" },
        custom_fields: [
          { name: "Fase atual", value: "Proforma enviada" },
          { name: "Data de envio da proforma", value: "2026-11-01" },
        ],
      },
      {
        id: "a",
        name: "Cotação",
        folder: { id: "1" },
        list: { id: "l2", name: "Atividades" },
        status: { status: "a fazer", type: "open" },
        due_date: "2026-11-03",
        assignees: [],
      },
      {
        id: "outside",
        name: "Fora da IBS",
        folder: { id: "other" },
        list: { id: "l3", name: "Outras" },
      },
      {
        id: "b",
        name: "Revisar documento",
        folder: { id: "2" },
        list: { id: "l4", name: "Atividades" },
      },
    ],
  };
  it("isola as Obras e não mistura tarefas de outros clientes", () => {
    const works = normalize(raw);
    expect(works).toHaveLength(2);
    expect(works[0]?.activities.map((x) => x.id)).toEqual(["a"]);
    expect(works[0]?.phase).toBe("Proforma enviada");
    expect(works[1]?.phase).toBeNull();
  });
  it("sinaliza atraso, ausência de dono e cobrança da proforma sem mudar fases", () => {
    const dashboard = buildDashboard(normalize(raw), "clickup", new Date("2026-11-09T12:00:00Z"));
    expect(dashboard.alerts.map((x) => x.kind)).toEqual(
      expect.arrayContaining(["overdue", "missing_owner", "proforma_followup", "missing_phase"]),
    );
    expect(dashboard.works[0]?.phase).toBe("Proforma enviada");
  });
  it("compara prazos no dia de São Paulo, não em UTC", () => {
    const works = normalize({
      folders: [{ id: "1", name: "Obra 1 | Cliente" }],
      tasks: [
        {
          id: "a",
          name: "Entrega",
          folder: { id: "1" },
          due_date: "2026-11-10T01:00:00Z",
          assignees: [{ id: 1, username: "Ana" }],
        },
      ],
    });
    const dashboard = buildDashboard(works, "clickup", new Date("2026-11-10T02:00:00Z"));
    expect(dashboard.summary.overdueActivities).toBe(0);
  });
  it("reconhece pastas e status da estrutura real sem ocultar tarefas de apoio", () => {
    const works = normalize({
      folders: [{ id: "real", name: "OBRA | 20260296 - AGROILECOM / EQUADOR" }],
      tasks: [
        {
          id: "apoio",
          name: "COMPARATIVOS E COTAÇÕES INICIAIS 09/11",
          folder: { id: "real" },
          list: { id: "list", name: "Acompanhamento da Obra" },
          status: { status: "entrada", type: "open" },
        },
        {
          id: "principal",
          name: "20260296 - AGROILECOM / EQUADOR",
          folder: { id: "real" },
          list: { id: "list", name: "Acompanhamento da Obra" },
          status: { status: "em cotação", type: "custom" },
          assignees: [{ id: 1, username: "Karen" }],
          custom_fields: [{ name: "Empresa", value: "AGROILECOM" }],
        },
      ],
    });
    expect(works).toHaveLength(1);
    expect(works[0]).toMatchObject({
      number: "20260296",
      client: "AGROILECOM",
      phase: "Em cotação",
    });
    expect(works[0]?.activities.map((task) => task.id)).toEqual(["apoio"]);
  });
  it("distingue pastas vazias de Obras com tarefas e ignora campos em branco", () => {
    const works = normalize({
      folders: [
        { id: "active", name: "Obra 20260245 | Cliente" },
        { id: "empty", name: "Obra | Prospecção" },
      ],
      tasks: [
        {
          id: "main",
          name: "20260245 - Cliente",
          folder: { id: "active" },
          list: { id: "list", name: "Acompanhamento da Obra" },
          status: { status: "em cotação", type: "custom" },
          custom_fields: [
            { name: "Empresa", value: " " },
            { name: "Fase atual", value: " " },
          ],
        },
      ],
    });
    const dashboard = buildDashboard(works, "clickup", new Date("2026-11-09T12:00:00Z"));
    expect(dashboard.summary).toMatchObject({
      totalWorks: 2,
      worksWithTasks: 1,
      emptyFolders: 1,
    });
    expect(works.find((work) => work.id === "active")).toMatchObject({
      taskCount: 1,
      client: null,
      phase: "Em cotação",
    });
  });
});
