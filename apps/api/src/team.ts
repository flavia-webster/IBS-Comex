import type { SourceData, TeamMember, TeamSnapshot, TeamTask } from "./types.js";
import {
  isTaskDone,
  isWorkFolder,
  localDay,
  rootFolderId,
  taskStatus,
  toIso,
} from "./taskUtils.js";

function deadline(
  dueAt: string | null,
  done: boolean,
  today: string,
  nextWeek: string,
): TeamTask["deadline"] {
  if (done) return "done";
  if (!dueAt) return "none";
  const day = localDay(dueAt);
  if (day < today) return "overdue";
  if (day === today) return "today";
  return day <= nextWeek ? "soon" : "later";
}

export function buildTeamSnapshot(
  sourceData: SourceData,
  source: TeamSnapshot["source"],
  now = new Date(),
): TeamSnapshot {
  const today = localDay(now.toISOString());
  const nextWeek = new Date(Date.parse(`${today}T00:00:00Z`) + 7 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const folders = new Map(sourceData.folders.map((folder) => [folder.id, folder]));
  const works = new Map(
    sourceData.folders.filter(isWorkFolder).map((folder) => [folder.id, folder.name]),
  );
  const spaces = new Map((sourceData.spaces || []).map((space) => [space.id, space.name]));
  const members = new Map<string, TeamMember>();
  const tasks: TeamTask[] = [];

  for (const task of sourceData.tasks) {
    const assignees = [
      ...new Map((task.assignees || []).map((person) => [String(person.id), person])).values(),
    ];
    if (!assignees.length) continue;
    const rootId = rootFolderId(task.folder?.id, folders);
    const dueAt = toIso(task.due_date);
    const done = isTaskDone(task);
    const dueState = deadline(dueAt, done, today, nextWeek);
    const teamTask: TeamTask = {
      id: task.id,
      name: task.name,
      url: source === "mock" ? null : task.url || null,
      assigneeIds: assignees.map((person) => String(person.id)),
      status: taskStatus(task),
      done,
      dueAt,
      deadline: dueState,
      spaceName: spaces.get(task.space?.id || "") || task.space?.name || "Espaço não informado",
      folderName: task.folder?.name || folders.get(task.folder?.id || "")?.name || null,
      listName: task.list?.name || null,
      workId: rootId && works.has(rootId) ? rootId : null,
      workName: rootId ? works.get(rootId) || null : null,
    };
    tasks.push(teamTask);
    for (const person of assignees) {
      const id = String(person.id);
      const member = members.get(id) || {
        id,
        name: person.username || person.email || `Usuário ${id}`,
        total: 0,
        active: 0,
        overdue: 0,
        dueSoon: 0,
      };
      member.total++;
      if (!done) member.active++;
      if (dueState === "overdue") member.overdue++;
      if (dueState === "today" || dueState === "soon") member.dueSoon++;
      members.set(id, member);
    }
  }
  const order: Record<TeamTask["deadline"], number> = {
    overdue: 0,
    today: 1,
    soon: 2,
    later: 3,
    none: 4,
    done: 5,
  };
  tasks.sort(
    (a, b) =>
      order[a.deadline] - order[b.deadline] ||
      (a.dueAt || "9999").localeCompare(b.dueAt || "9999") ||
      a.name.localeCompare(b.name, "pt-BR"),
  );
  return {
    source,
    fetchedAt: now.toISOString(),
    stale: false,
    error: null,
    members: [...members.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    tasks,
  };
}
