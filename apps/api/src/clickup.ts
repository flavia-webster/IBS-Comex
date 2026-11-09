import type { Config } from "./config.js";
import type { ClickUpFolder, ClickUpSpace, ClickUpTask, SourceData } from "./types.js";

const API = "https://api.clickup.com/api/v2";
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class ClickUpReader {
  constructor(
    private readonly config: Config,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  private async get<T>(path: string): Promise<T> {
    let last: Error = new Error("Falha no ClickUp");
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const response = await this.fetcher(`${API}${path}`, {
          method: "GET",
          headers: { Authorization: this.config.token, Accept: "application/json" },
          signal: AbortSignal.timeout(12_000),
        });
        if (response.ok) return (await response.json()) as T;
        if (response.status === 401 || response.status === 403)
          throw new Error(
            `Acesso ClickUp negado (${response.status}). Confira a conta IBS e o token.`,
          );
        if (response.status === 404)
          throw new Error("Workspace ou espaço IBS não encontrado no ClickUp.");
        last = new Error(`ClickUp indisponível (${response.status})`);
        if (response.status !== 429 && response.status < 500) break;
        const retryAfter = Number(response.headers.get("retry-after") || 0) * 1000;
        if (attempt < 3) await pause(Math.min(5_000, Math.max(retryAfter, 250 * 2 ** attempt)));
      } catch (error) {
        last = error instanceof Error ? error : new Error("Falha de conexão com ClickUp");
        if (/Acesso ClickUp negado|não encontrado/.test(last.message)) break;
        if (attempt < 3) await pause(250 * 2 ** attempt);
      }
    }
    throw last;
  }

  private async readTasks(spaceId?: string): Promise<ClickUpTask[]> {
    const tasks = new Map<string, ClickUpTask>();
    for (let page = 0; page < 500; page++) {
      const query = new URLSearchParams({
        page: String(page),
        include_closed: "true",
        subtasks: "true",
        order_by: "id",
      });
      if (spaceId) query.append("space_ids[]", spaceId);
      const response = await this.get<{ tasks: ClickUpTask[] }>(
        `/team/${this.config.workspaceId}/task?${query}`,
      );
      const batch = response.tasks || [];
      let added = 0;
      for (const task of batch)
        if (!tasks.has(task.id)) {
          tasks.set(task.id, task);
          added++;
        }
      if (batch.length < 100) return [...tasks.values()];
      if (added === 0)
        throw new Error("Paginação ClickUp repetiu tarefas; atualização interrompida.");
    }
    throw new Error("Limite de paginação ClickUp excedido; atualização interrompida.");
  }

  async load(): Promise<SourceData> {
    const [foldersResponse, tasks] = await Promise.all([
      this.get<{ folders: ClickUpFolder[] }>(`/space/${this.config.spaceId}/folder?archived=false`),
      this.readTasks(this.config.spaceId),
    ]);
    return { folders: foldersResponse.folders || [], tasks };
  }

  async loadTeam(): Promise<SourceData> {
    const [foldersResponse, spacesResponse, tasks] = await Promise.all([
      this.get<{ folders: ClickUpFolder[] }>(`/space/${this.config.spaceId}/folder?archived=false`),
      this.get<{ spaces: Array<{ id: string; name: string }> }>(
        `/team/${this.config.workspaceId}/space?archived=false`,
      ),
      this.readTasks(),
    ]);
    const spaces = spacesResponse.spaces || [];
    const known = new Set(spaces.map((space) => space.id));
    const missingIds = [
      ...new Set(
        tasks
          .filter((task) => task.space?.id && !task.space.name && !known.has(task.space.id))
          .map((task) => task.space!.id),
      ),
    ];
    const extra = await Promise.all(
      missingIds.map(async (id) => {
        try {
          const space = await this.get<ClickUpSpace>(`/space/${id}`);
          return space.name ? { id, name: space.name } : null;
        } catch {
          return null;
        }
      }),
    );
    return {
      folders: foldersResponse.folders || [],
      spaces: [...spaces, ...extra.filter((space): space is ClickUpSpace => space !== null)],
      tasks,
    };
  }
}
