import { describe, expect, it } from "vitest";
import { ClickUpReader } from "./clickup.js";
import type { Config } from "./config.js";

const config: Config = {
  port: 3001,
  source: "clickup",
  origin: "http://localhost:5173",
  ttl: 60_000,
  token: "test-token",
  workspaceId: "90171483177",
  spaceId: "90177668619",
  appUser: "user",
  appPassword: "password",
  localPreview: false,
};

describe("leitor ClickUp", () => {
  it("busca todas as páginas do espaço IBS e remove IDs duplicados", async () => {
    const urls: string[] = [];
    const fakeFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      urls.push(url);
      expect(init?.method).toBe("GET");
      expect((init?.headers as Record<string, string>).Authorization).toBe("test-token");
      if (url.includes("/folder"))
        return new Response(JSON.stringify({ folders: [{ id: "1", name: "Obra 1 | Cliente" }] }), {
          status: 200,
        });
      const page = Number(new URL(url).searchParams.get("page"));
      const tasks =
        page === 0
          ? Array.from({ length: 100 }, (_, i) => ({ id: String(i) }))
          : [{ id: "99" }, { id: "100" }];
      return new Response(JSON.stringify({ tasks }), { status: 200 });
    }) as typeof fetch;
    const data = await new ClickUpReader(config, fakeFetch).load();
    expect(data.tasks).toHaveLength(101);
    expect(urls.filter((url) => url.includes("/task?"))).toHaveLength(2);
    expect(urls.every((url) => url.includes("90177668619"))).toBe(true);
  });
  it("consulta o workspace inteiro para a Equipe, sem filtro de espaço", async () => {
    const urls: string[] = [];
    const fakeFetch = (async (input: string | URL | Request) => {
      const url = String(input);
      urls.push(url);
      if (url.includes("/folder"))
        return new Response(JSON.stringify({ folders: [] }), { status: 200 });
      if (url.includes("/space?"))
        return new Response(JSON.stringify({ spaces: [{ id: "a", name: "Obras" }] }), {
          status: 200,
        });
      if (url.endsWith("/space/b"))
        return new Response(JSON.stringify({ id: "b", name: "Obras | Pedido ao Embarque" }), {
          status: 200,
        });
      return new Response(
        JSON.stringify({ tasks: [{ id: "outro-espaco", space: { id: "b" }, assignees: [] }] }),
        {
          status: 200,
        },
      );
    }) as typeof fetch;
    const data = await new ClickUpReader(config, fakeFetch).loadTeam();
    expect(data.tasks.map((task) => task.id)).toEqual(["outro-espaco"]);
    expect(data.spaces?.find((space) => space.id === "b")?.name).toBe("Obras | Pedido ao Embarque");
    const taskUrl = urls.find((url) => url.includes("/task?"));
    expect(taskUrl).toBeDefined();
    expect(taskUrl).not.toContain("space_ids");
    expect(taskUrl).toContain("include_closed=true");
    expect(taskUrl).toContain("subtasks=true");
  });
});
