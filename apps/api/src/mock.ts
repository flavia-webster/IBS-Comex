import type { ClickUpFolder, ClickUpTask, SourceData } from "./types.js";

const offset = (days: number) => String(Date.now() + days * 86_400_000);
const people: Record<string, { id: number; name: string }> = {
  Comercial: { id: 2, name: "Ana Ribeiro" },
  Compras: { id: 3, name: "Bruno Martins" },
  Exportação: { id: 4, name: "Camila Rocha" },
  Expedição: { id: 5, name: "Daniela Luz" },
  Logística: { id: 6, name: "Elisa Moraes" },
  Financeiro: { id: 7, name: "Felipe Costa" },
};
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
  owner: string,
  proformaDays?: number,
): ClickUpTask => ({
  id: `main-${folder.id}`,
  name: folder.name,
  folder,
  list: { id: `list-${folder.id}`, name: "Acompanhamento da Obra" },
  assignees: [{ id: people[owner]?.id || 1, username: people[owner]?.name || owner }],
  space: { id: "demo-obras", name: "Obras" },
  status: { status: "em andamento", type: "custom" },
  custom_fields: [
    { name: "Fase atual", value: phase },
    { name: "Empresa", value: folder.name.split("|").slice(1).join("|").trim() },
    { name: "Situação financeira", value: finance },
    { name: "Responsável principal", value: people[owner]?.name || owner },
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
  space: { id: "demo-obras", name: "Obras" },
  list: { id: `activities-${folder.id}`, name: "Atividades da Obra" },
  due_date: dueDays === null ? null : offset(dueDays),
  date_updated: offset(-1),
  assignees: owner ? [{ id: people[owner]?.id || 1, username: people[owner]?.name || owner }] : [],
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
    spaces: [
      { id: "demo-obras", name: "Obras" },
      { id: "demo-crm", name: "CRM" },
      { id: "demo-gestao", name: "Gestão interna" },
    ],
    tasks: [
      main(a, "Em cotação", "Não iniciado", "Comercial"),
      main(b, "Proforma enviada", "Aguardando entrada", "Comercial", -9),
      main(c, "Preparação da carga e documentações", "Parcial", "Exportação"),
      main(d, "Embarcado", "Pendente", "Logística"),
      main(e, "Entregue no destino", "Quitado", "Financeiro"),
      activity(a, "demo-a1", "Comparar preços dos fornecedores", -2, "Comercial"),
      activity(a, "demo-a2", "Conferir itens solicitados", 3, "Compras"),
      activity(b, "demo-b1", "Cobrar retorno da proforma", 1, "Comercial"),
      activity(b, "demo-b2", "Revisar condição de pagamento", null, null),
      activity(c, "demo-c1", "Conferir packing list", 2, "Exportação"),
      activity(c, "demo-c2", "Validar invoice", -1, "Expedição"),
      activity(d, "demo-d1", "Confirmar previsão de chegada", 4, "Logística"),
      activity(d, "demo-d2", "Registrar comprovante de embarque", -3, "Exportação", "concluído"),
      activity(e, "demo-e1", "Arquivar comprovante de quitação", 5, "Financeiro"),
      ...[
        {
          id: "demo-client-1",
          company: "MALCA",
          country: "Uruguai",
          list: "Negociações",
          segment: "Agronegócio",
        },
        {
          id: "demo-client-2",
          company: "MALCA",
          country: "Uruguai",
          list: "Contatos",
          segment: "Agronegócio",
        },
        {
          id: "demo-client-3",
          company: "Atlântico",
          country: "Colômbia",
          list: "Negociações",
          segment: "Indústria",
        },
        {
          id: "demo-client-4",
          company: "Boreal",
          country: "Argentina",
          list: "Contatos",
          segment: "Agronegócio",
        },
        {
          id: "demo-client-5",
          company: "Aurora",
          country: "Colombia",
          list: "Negociações",
          segment: "Indústria",
        },
        {
          id: "demo-client-6",
          company: "Mercúrio",
          country: "Equador",
          list: "Negociações",
          segment: "Logística",
        },
      ].map(({ id, company, country, list, segment }): ClickUpTask => ({
        id,
        name: company,
        space: { id: "demo-crm", name: "CRM" },
        list: { id: `demo-${list}`, name: list },
        custom_fields: [
          { name: "Empresa", value: company },
          { name: "País", value: country },
          { name: "Segmento", value: segment },
        ],
      })),
      {
        id: "demo-crm-1",
        name: "Atualizar cadastros de contatos",
        folder: { id: "demo-crm-folder", name: "Relacionamento" },
        space: { id: "demo-crm", name: "CRM" },
        list: { id: "demo-crm-list", name: "Contatos" },
        assignees: [{ id: 2, username: "Ana Ribeiro" }],
        due_date: offset(0),
        status: { status: "em produção", type: "custom" },
      },
      {
        id: "demo-fin-1",
        name: "Revisar crédito do cliente",
        folder: { id: "demo-fin-folder", name: "Financeiro" },
        space: { id: "demo-gestao", name: "Gestão interna" },
        list: { id: "demo-fin-list", name: "Cobranças" },
        assignees: [{ id: 7, username: "Felipe Costa" }],
        due_date: offset(2),
        status: { status: "a fazer", type: "open" },
      },
      {
        id: "demo-oea-1",
        name: "Conferir relatório OEA",
        folder: { id: "demo-internal-folder", name: "Qualidade" },
        space: { id: "demo-gestao", name: "Gestão interna" },
        list: { id: "demo-internal-list", name: "Rotina" },
        assignees: [{ id: 4, username: "Camila Rocha" }],
        due_date: offset(-1),
        status: { status: "em produção", type: "custom" },
      },
      {
        id: "demo-co-1",
        name: "Validar limites de pagamento",
        folder: { id: "demo-fin-folder", name: "Financeiro" },
        space: { id: "demo-gestao", name: "Gestão interna" },
        list: { id: "demo-fin-list", name: "Cobranças" },
        assignees: [
          { id: 2, username: "Ana Ribeiro" },
          { id: 7, username: "Felipe Costa" },
        ],
        due_date: offset(5),
        status: { status: "a fazer", type: "open" },
      },
      {
        id: "demo-done-1",
        name: "Preparar treinamento interno",
        folder: { id: "demo-internal-folder", name: "Qualidade" },
        space: { id: "demo-gestao", name: "Gestão interna" },
        list: { id: "demo-internal-list", name: "Rotina" },
        assignees: [{ id: 3, username: "Bruno Martins" }],
        due_date: offset(-5),
        date_closed: offset(-3),
        status: { status: "concluído", type: "closed" },
      },
    ],
  };
}
