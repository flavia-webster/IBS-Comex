import type { Activity, ClickUpField, ClickUpTask, SourceData, Work } from "./types.js";
import {
  clientKey,
  isTaskDone,
  isWorkFolder,
  rootFolderId,
  taskStatus,
  toIso,
  workNumber,
} from "./taskUtils.js";

const tidy = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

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
    return (option?.name || option?.label || value).trim() || null;
  }
  if (typeof value === "number") {
    const option = item?.type_config?.options?.find((x) => x.orderindex === value);
    return (option?.name || option?.label || String(value)).trim() || null;
  }
  if (Array.isArray(value))
    return (
      value
        .map((x) =>
          typeof x === "string"
            ? x.trim()
            : String((x as { username?: string }).username || "").trim(),
        )
        .filter(Boolean)
        .join(", ") || null
    );
  return null;
};

const fieldDate = (task: ClickUpTask, names: string[]) => toIso(field(task, names)?.value);
const owners = (task: ClickUpTask) =>
  task.assignees?.map((person) => person.username || person.email || String(person.id)) || [];

const phaseNames: Record<string, string> = {
  entrada: "Cotação inicial",
  "em cotacao": "Em cotação",
  "comparativo enviado": "Comparativo enviado",
  "proforma enviada": "Proforma enviada",
  "compra autorizada": "Compra autorizada",
  "emitindo oc / aguardando": "Emitindo OC e aguardando mercadorias",
  "preparacao de carga/docs": "Preparação da carga e documentações",
  "aguardando coleta": "Aguardando coleta",
  embarcado: "Embarcado",
  concluida: "Concluída",
};

function primaryScore(task: ClickUpTask, number: string | null): number {
  const name = tidy(task.name);
  let score = 0;
  if (number && new RegExp(`^(?:obra\\s*)?${number}(?!\\d)`).test(name)) score += 8;
  else if (/^\d{3,}\b/.test(name)) score += 5;
  if (fieldText(task, ["Empresa"])) score += 4;
  if (owners(task).length) score++;
  if (/comparativ|orcament|cotac|iniciai|document|checklist/.test(name)) score -= 8;
  return score;
}

export function normalize(source: SourceData): Work[] {
  const folders = new Map(source.folders.map((folder) => [folder.id, folder]));
  const works = new Map<string, Work>();
  for (const folder of source.folders.filter(isWorkFolder)) {
    works.set(folder.id, {
      id: folder.id,
      taskCount: 0,
      number: workNumber(folder.name),
      name: folder.name,
      client: null,
      clientId: null,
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

  const grouped = new Map<string, ClickUpTask[]>();
  for (const task of source.tasks) {
    const folderId = rootFolderId(task.folder?.id, folders);
    if (!folderId || !works.has(folderId)) continue;
    const list = grouped.get(folderId) || [];
    list.push(task);
    grouped.set(folderId, list);
  }

  for (const [id, tasks] of grouped) {
    const work = works.get(id)!;
    work.taskCount = tasks.length;
    const ranked = tasks
      .filter((task) => /acompanhamento da obra|registro principal/i.test(task.list?.name || ""))
      .map((task) => ({ task, score: primaryScore(task, work.number) }))
      .sort((a, b) => b.score - a.score);
    const main = ranked[0] && ranked[0].score >= 4 ? ranked[0].task : null;
    if (main) {
      work.number ||= main.name.match(/^\s*(\d{3,})\b/)?.[1] || null;
      work.client = fieldText(main, ["Empresa"]);
      work.clientId = work.client ? clientKey(work.client) || null : null;
      const rawPhase = taskStatus(main);
      work.phase =
        fieldText(main, ["Fase atual", "Fase da Obra", "Fase"]) ||
        phaseNames[tidy(rawPhase)] ||
        (rawPhase === "Sem status" ? null : rawPhase);
      work.primaryOwner =
        fieldText(main, ["Responsável principal", "Responsável da Obra"]) ||
        owners(main)[0] ||
        null;
      work.nextAction = fieldText(main, ["Próxima ação", "Proxima acao"]);
      work.nextOwner = fieldText(main, ["Dono da ação", "Responsável pela próxima ação"]);
      work.nextDueAt =
        fieldDate(main, ["Data da próxima ação", "Prazo da próxima ação", "Prazo próxima ação"]) ||
        toIso(main.due_date);
      work.proformaSentAt = fieldDate(main, ["Data de envio da proforma", "Proforma enviada em"]);
      work.proformaResponse = fieldText(main, [
        "Situação do retorno da proforma",
        "Retorno da proforma",
      ]);
      work.financialStatus = fieldText(main, ["Situação financeira", "Status financeiro"]);
      work.paymentDueAt = fieldDate(main, ["Próximo vencimento", "Vencimento do pagamento"]);
      const pending = fieldText(main, ["Documentos pendentes"]);
      work.documentsPending = pending
        ? pending
            .split(/[,;\n]/)
            .map((item) => item.trim())
            .filter(Boolean)
        : [];
    }
    for (const task of tasks) {
      if (task.id === main?.id) continue;
      const activity: Activity = {
        id: task.id,
        name: task.name,
        url: task.url || null,
        workId: work.id,
        list: task.list?.name || null,
        status: taskStatus(task),
        done: isTaskDone(task),
        owner: owners(task),
        dueAt: toIso(task.due_date),
        updatedAt: toIso(task.date_updated),
        tags: task.tags?.map((tag) => tag.name) || [],
      };
      work.activities.push(activity);
    }
  }

  for (const work of works.values()) {
    work.activities.sort((a, b) => (a.dueAt || "9999").localeCompare(b.dueAt || "9999"));
    const first = work.activities.find((activity) => !activity.done && activity.dueAt);
    if (!work.nextAction && first) work.nextAction = first.name;
    if (!work.nextOwner && first) work.nextOwner = first.owner[0] || null;
    if (!work.nextDueAt && first) work.nextDueAt = first.dueAt;
  }
  return [...works.values()].sort((a, b) => {
    const activityRank = (work: Work) => (work.phase || work.activities.length ? 0 : 1);
    return (
      activityRank(a) - activityRank(b) ||
      (a.nextDueAt || "9999").localeCompare(b.nextDueAt || "9999") ||
      a.name.localeCompare(b.name, "pt-BR")
    );
  });
}
