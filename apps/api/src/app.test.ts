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
});
