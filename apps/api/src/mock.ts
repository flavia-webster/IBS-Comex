import type { ClickUpFolder, ClickUpTask, SourceData } from "./types.js";

const offset = (days: number) => String(Date.now() + days * 86_400_000);
const folders: ClickUpFolder[] = [
  { id: "demo-272", name: "Obra 272 | MALCA" },
  { id: "demo-273", name: "Obra 273 | Atlântico" },
  { id: "demo-274", name: "Obra 274 | Boreal" },
  { id: "demo-275", name: "Obra 275 | Aurora" },
  { id: "demo-276", name: "Obra 276 | Mercúrio" },
];
const main = (
  folder: ClickUpFolder,
  phase: string,
  finance: string,
  proformaDays?: number,
): ClickUpTask => ({
  id: `main-${folder.id}`,
  name: folder.name,
  folder,
  list: { id: `list-${folder.id}`, name: "Acompanhamento da Obra" },
  assignees: [{ id: 1, username: "Equipe IBS" }],
  status: { status: "em andamento", type: "custom" },
  custom_fields: [
    { name: "Fase atual", value: phase },
    { name: "Situação financeira", value: finance },
    { name: "Responsável principal", value: "Equipe IBS" },
    ...(proformaDays === undefined
      ? []
      : [{ name: "Data de envio da proforma", value: offset(proformaDays) }]),
  ],
});
const activity = (
  folder: ClickUpFolder,
  id: string,
  name: string,
  dueDays: number | null,
  owner: string | null,
  status = "em produção",
): ClickUpTask => ({
  id,
  name,
  folder,
  list: { id: `activities-${folder.id}`, name: "Atividades da Obra" },
  due_date: dueDays === null ? null : offset(dueDays),
  date_updated: offset(-1),
  assignees: owner ? [{ id: id.length, username: owner }] : [],
  status: { status, type: status === "concluído" ? "closed" : "custom" },
  url: `https://app.clickup.com/t/${id}`,
});

export function mockSource(): SourceData {
  const [a, b, c, d, e] = folders as [
    ClickUpFolder,
    ClickUpFolder,
    ClickUpFolder,
    ClickUpFolder,
    ClickUpFolder,
  ];
  return {
    folders,
    tasks: [
      main(a, "Em cotação", "Não iniciado"),
      main(b, "Proforma enviada", "Aguardando entrada", -9),
      main(c, "Preparação da carga e documentações", "Parcial"),
      main(d, "Embarcado", "Pendente"),
      main(e, "Entregue no destino", "Quitado"),
      activity(a, "demo-a1", "Comparar preços dos fornecedores", -2, "Comercial"),
      activity(a, "demo-a2", "Conferir itens solicitados", 3, "Compras"),
      activity(b, "demo-b1", "Cobrar retorno da proforma", 1, "Comercial"),
      activity(b, "demo-b2", "Revisar condição de pagamento", null, null),
      activity(c, "demo-c1", "Conferir packing list", 2, "Exportação"),
      activity(c, "demo-c2", "Validar invoice", -1, "Expedição"),
      activity(d, "demo-d1", "Confirmar previsão de chegada", 4, "Logística"),
      activity(d, "demo-d2", "Registrar comprovante de embarque", -3, "Exportação", "concluído"),
      activity(e, "demo-e1", "Arquivar comprovante de quitação", 5, "Financeiro"),
    ],
  };
}
