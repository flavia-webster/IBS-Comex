import { describe, expect, it } from "vitest";
import { buildTeamSnapshot } from "./team.js";
import type { SourceData } from "./types.js";

describe("equipe IBS", () => {
  const raw: SourceData = {
    folders: [
      { id: "obra", name: "Obra 272 | MALCA" },
      { id: "filha", name: "Exportação", parent_folder: "obra" },
    ],
    spaces: [
      { id: "obras", name: "Obras" },
      { id: "crm", name: "CRM" },
    ],
    tasks: [
      {
        id: "obra-1",
        name: "Comparar fornecedores",
        folder: { id: "filha", name: "Exportação" },
        space: { id: "obras" },
        assignees: [{ id: 11, username: "Ana" }],
        due_date: "2026-11-08T12:00:00Z",
        status: { status: "em andamento", type: "custom" },
      },
      {
        id: "crm-1",
        name: "Atualizar contato",
        folder: { id: "crm-folder", name: "Contatos" },
        space: { id: "crm" },
        assignees: [
          { id: 11, username: "Ana" },
          { id: 12, username: "Bruno" },
        ],
        due_date: "2026-11-12T12:00:00Z",
        status: { status: "a fazer", type: "open" },
      },
      {
        id: "done-1",
        name: "Tarefa concluída",
        space: { id: "crm" },
        assignees: [{ id: 11, username: "Ana" }],
        due_date: "2026-11-01T12:00:00Z",
        date_closed: "2026-11-02T12:00:00Z",
        status: { status: "concluído", type: "closed" },
      },
      {
        id: "same-name",
        name: "Outra Ana",
        assignees: [{ id: 13, username: "Ana" }],
      },
    ],
  };

  it("inclui tarefas de todos os espaços, inclusive concluídas e compartilhadas", () => {
    const team = buildTeamSnapshot(raw, "clickup", new Date("2026-11-09T12:00:00Z"));
    expect(team.tasks).toHaveLength(4);
    expect(team.members).toHaveLength(3);
    const ana = team.members.find((member) => member.id === "11");
    expect(ana).toMatchObject({ total: 3, active: 2, overdue: 1, dueSoon: 1 });
    expect(team.members.find((member) => member.id === "13")?.total).toBe(1);
    expect(team.tasks.find((task) => task.id === "obra-1")?.workName).toBe("Obra 272 | MALCA");
    expect(team.tasks.find((task) => task.id === "crm-1")?.spaceName).toBe("CRM");
    expect(team.tasks.find((task) => task.id === "done-1")?.deadline).toBe("done");
  });
});
