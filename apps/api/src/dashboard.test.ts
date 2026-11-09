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
});
