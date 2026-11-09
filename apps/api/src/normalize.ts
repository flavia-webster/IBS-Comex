import type { Activity, ClickUpField, ClickUpTask, SourceData, Work } from "./types.js";

const tidy = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const toIso = (value: unknown): string | null => {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(
    typeof value === "number" || /^\d+$/.test(String(value)) ? Number(value) : String(value),
  );
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};
const field = (task: ClickUpTask, names: string[]): ClickUpField | undefined =>
  task.custom_fields?.find((item) => names.some((name) => tidy(item.name) === tidy(name)));
const fieldText = (task: ClickUpTask, names: string[]): string | null => {
  const item = field(task, names);
  const value = item?.value;
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "string") {
    const option = item?.type_config?.options?.find(
      (x) => x.id === value || String(x.orderindex) === value,
    );
    return option?.name || option?.label || value;
  }
  if (typeof value === "number") {
    const option = item?.type_config?.options?.find((x) => x.orderindex === value);
    return option?.name || option?.label || String(value);
  }
  if (Array.isArray(value))
    return (
      value
        .map((x) =>
          typeof x === "string" ? x : String((x as { username?: string }).username || ""),
        )
        .filter(Boolean)
        .join(", ") || null
    );
  return null;
};
const fieldDate = (task: ClickUpTask, names: string[]) => toIso(field(task, names)?.value);
const owners = (task: ClickUpTask) =>
  task.assignees?.map((person) => person.username || person.email || String(person.id)) || [];
const status = (task: ClickUpTask) =>
  typeof task.status === "string" ? task.status : task.status?.status || "Sem status";
const done = (task: ClickUpTask) =>
  Boolean(task.date_closed) ||
  (typeof task.status !== "string" && ["done", "closed"].includes(task.status?.type || ""));
const folderParent = (parent: SourceData["folders"][number]["parent_folder"]) =>
  typeof parent === "string" ? parent : parent?.id;

export function normalize(source: SourceData): Work[] {
  const folders = new Map(source.folders.map((folder) => [folder.id, folder]));
  const works = new Map<string, Work>();
  for (const folder of source.folders.filter(
    (folder) =>
      !folderParent(folder.parent_folder) && /^Obra\s*#?[\w-]+\s*[|–-]\s*.+$/i.test(folder.name),
  )) {
    const match = folder.name.match(/^Obra\s*#?([\w-]+)\s*[|–-]\s*(.+)$/i);
    works.set(folder.id, {
      id: folder.id,
      number: match?.[1] || null,
      name: folder.name,
      client: match?.[2]?.trim() || null,
      phase: null,
      primaryOwner: null,
      nextAction: null,
      nextOwner: null,
      nextDueAt: null,
      proformaSentAt: null,
      proformaResponse: null,
      financialStatus: null,
      paymentDueAt: null,
      documentsPending: [],
      activities: [],
    });
  }
  for (const task of source.tasks) {
    let folderId = task.folder?.id;
    const seen = new Set<string>();
    while (
      folderId &&
      folders.has(folderId) &&
      folderParent(folders.get(folderId)?.parent_folder) &&
      !seen.has(folderId)
    ) {
      seen.add(folderId);
      folderId = folderParent(folders.get(folderId)?.parent_folder);
    }
    const work = folderId ? works.get(folderId) : undefined;
    if (!work) continue;
    const isMain =
      /acompanhamento da obra|registro principal/i.test(task.list?.name || "") &&
      !task.name.match(/^(atividade|ação|documento)\b/i);
    if (isMain) {
      work.phase = fieldText(task, ["Fase atual", "Fase da Obra", "Fase"]) || work.phase;
      work.primaryOwner =
        fieldText(task, ["Responsável principal", "Responsável da Obra"]) ||
        owners(task)[0] ||
        work.primaryOwner;
      work.nextAction = fieldText(task, ["Próxima ação", "Proxima acao"]) || work.nextAction;
      work.nextOwner =
        fieldText(task, ["Dono da ação", "Responsável pela próxima ação"]) || work.nextOwner;
      work.nextDueAt =
        fieldDate(task, ["Prazo da próxima ação", "Prazo próxima ação"]) || work.nextDueAt;
      work.proformaSentAt =
        fieldDate(task, ["Data de envio da proforma", "Proforma enviada em"]) ||
        work.proformaSentAt;
      work.proformaResponse =
        fieldText(task, ["Situação do retorno da proforma", "Retorno da proforma"]) ||
        work.proformaResponse;
      work.financialStatus =
        fieldText(task, ["Situação financeira", "Status financeiro"]) || work.financialStatus;
      work.paymentDueAt =
        fieldDate(task, ["Próximo vencimento", "Vencimento do pagamento"]) || work.paymentDueAt;
      const pending = fieldText(task, ["Documentos pendentes"]);
      work.documentsPending = pending
        ? pending
            .split(/[,;\n]/)
            .map((x) => x.trim())
            .filter(Boolean)
        : work.documentsPending;
      continue;
    }
    const activity: Activity = {
      id: task.id,
      name: task.name,
      url: task.url || null,
      workId: work.id,
      list: task.list?.name || null,
      status: status(task),
      done: done(task),
      owner: owners(task),
      dueAt: toIso(task.due_date),
      updatedAt: toIso(task.date_updated),
      tags: task.tags?.map((tag) => tag.name) || [],
    };
    work.activities.push(activity);
  }
  for (const work of works.values()) {
    work.activities.sort((a, b) => (a.dueAt || "9999").localeCompare(b.dueAt || "9999"));
    const first = work.activities.find((activity) => !activity.done && activity.dueAt);
    if (!work.nextAction && first) work.nextAction = first.name;
    if (!work.nextOwner && first) work.nextOwner = first.owner[0] || null;
    if (!work.nextDueAt && first) work.nextDueAt = first.dueAt;
  }
  return [...works.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
