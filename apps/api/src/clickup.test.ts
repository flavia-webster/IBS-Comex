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
});
