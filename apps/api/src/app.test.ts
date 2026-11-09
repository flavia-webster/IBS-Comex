import { afterEach, describe, expect, it } from "vitest";
import type { Server } from "node:http";
import { createApp } from "./app.js";
import type { Config } from "./config.js";
import type { SourceData } from "./types.js";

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
let server: Server | null = null;
afterEach(async () => {
  if (server)
    await new Promise<void>((resolve, reject) =>
      server!.close((error) => (error ? reject(error) : resolve())),
    );
  server = null;
});

describe("API protegida", () => {
  it("abre a prévia local sem login somente pela interface de loopback", async () => {
    const source: SourceData = { folders: [{ id: "1", name: "Obra 1 | Cliente" }], tasks: [] };
    server = createApp(
      { ...config, localPreview: true, appUser: "", appPassword: "" },
      async () => source,
    ).listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server!.once("listening", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Porta não disponível");
    const response = await fetch(`http://127.0.0.1:${address.port}/api/dashboard`);
    expect(response.status).toBe(200);
  });
  it("exige credenciais antes de entregar dados reais", async () => {
    const source: SourceData = { folders: [{ id: "1", name: "Obra 1 | Cliente" }], tasks: [] };
    server = createApp(config, async () => source).listen(0);
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Porta não disponível");
    const url = `http://127.0.0.1:${address.port}/api/dashboard`;
    const denied = await fetch(url);
    expect(denied.status).toBe(401);
    const allowed = await fetch(url, {
      headers: { Authorization: `Basic ${Buffer.from("user:password").toString("base64")}` },
    });
    expect(allowed.status).toBe(200);
    expect((await allowed.json()).summary.totalWorks).toBe(1);
  });
  it("protege a rota Equipe e reutiliza o cache da leitura do workspace", async () => {
    let loads = 0;
    const source: SourceData = {
      folders: [{ id: "1", name: "Obra 1 | Cliente" }],
      spaces: [{ id: "crm", name: "CRM" }],
      tasks: [
        {
          id: "task",
          name: "Revisar contato",
          space: { id: "crm" },
          assignees: [{ id: 12, username: "Ana" }],
        },
      ],
    };
    server = createApp(
      config,
      async () => source,
      async () => {
        loads++;
        return source;
      },
    ).listen(0);
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Porta não disponível");
    const url = `http://127.0.0.1:${address.port}/api/team`;
    expect((await fetch(url)).status).toBe(401);
    const headers = { Authorization: `Basic ${Buffer.from("user:password").toString("base64")}` };
    const first = await fetch(url, { headers });
    expect(first.status).toBe(200);
    const snapshot = await first.json();
    expect(snapshot.tasks[0].spaceName).toBe("CRM");
    expect(snapshot.members[0].name).toBe("Ana");
    await fetch(url, { headers });
    const clients = await fetch(`http://127.0.0.1:${address.port}/api/clients`, { headers });
    expect(clients.status).toBe(200);
    expect(loads).toBe(1);
  });
});
