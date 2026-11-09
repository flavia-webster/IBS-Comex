import express from "express";
import cors from "cors";
import { existsSync } from "node:fs";
import { timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import type { Config } from "./config.js";
import { ClickUpReader } from "./clickup.js";
import { mockSource } from "./mock.js";
import { normalize } from "./normalize.js";
import { buildDashboard } from "./dashboard.js";
import { buildTeamSnapshot } from "./team.js";
import { buildClientsSnapshot } from "./clients.js";
import type { ClientsSnapshot, Dashboard, SourceData, TeamSnapshot } from "./types.js";

type Loader = () => Promise<SourceData>;

export function createApp(config: Config, loader?: Loader, teamLoader?: Loader) {
  const app = express();
  const allowed = config.origin
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  app.use(
    cors({ origin: (origin, callback) => callback(null, !origin || allowed.includes(origin)) }),
  );
  app.disable("x-powered-by");
  app.get("/api/health", (_request, response) =>
    response.json({ ok: true, source: config.source, cachedAt: cached?.fetchedAt || null }),
  );
  if (config.source === "clickup")
    app.use((request, response, next) => {
      if (
        config.localPreview &&
        ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(request.socket.localAddress || "")
      ) {
        next();
        return;
      }
      const value = request.headers.authorization || "";
      const encoded = value.startsWith("Basic ") ? value.slice(6) : "";
      let user = "";
      let password = "";
      try {
        const pair = Buffer.from(encoded, "base64").toString("utf8");
        const divider = pair.indexOf(":");
        if (divider >= 0) {
          user = pair.slice(0, divider);
          password = pair.slice(divider + 1);
        }
      } catch {
        /* acesso recusado */
      }
      const same = (a: string, b: string) => {
        const left = Buffer.from(a);
        const right = Buffer.from(b);
        return left.length === right.length && timingSafeEqual(left, right);
      };
      if (!same(user, config.appUser) || !same(password, config.appPassword)) {
        response.setHeader("WWW-Authenticate", 'Basic realm="IBS Comex"');
        response.status(401).send("Acesso restrito");
        return;
      }
      next();
    });
  app.use((_request, response, next) => {
    response.setHeader("Cache-Control", "no-store");
    next();
  });
  const reader = config.source === "clickup" ? new ClickUpReader(config) : null;
  const load =
    loader || (config.source === "mock" ? async () => mockSource() : () => reader!.load());
  const loadTeam =
    teamLoader || (config.source === "mock" ? async () => mockSource() : () => reader!.loadTeam());
  let cached: Dashboard | null = null;
  let validUntil = 0;
  let inflight: Promise<Dashboard> | null = null;
  let teamCached: TeamSnapshot | null = null;
  let teamValidUntil = 0;
  let teamInflight: Promise<TeamSnapshot> | null = null;
  let clientsCached: ClientsSnapshot | null = null;
  let clientsValidUntil = 0;
  let clientsInflight: Promise<ClientsSnapshot> | null = null;
  let workspaceCached: SourceData | null = null;
  let workspaceValidUntil = 0;
  let workspaceInflight: Promise<SourceData> | null = null;

  async function workspace(): Promise<SourceData> {
    if (workspaceCached && Date.now() < workspaceValidUntil) return workspaceCached;
    if (!workspaceInflight)
      workspaceInflight = loadTeam()
        .then((raw) => {
          workspaceCached = raw;
          workspaceValidUntil = Date.now() + config.ttl;
          return raw;
        })
        .finally(() => {
          workspaceInflight = null;
        });
    return workspaceInflight;
  }

  async function dashboard(): Promise<Dashboard> {
    if (cached && Date.now() < validUntil) return cached;
    if (!inflight)
      inflight = load()
        .then((raw) => {
          cached = buildDashboard(normalize(raw), config.source);
          validUntil = Date.now() + config.ttl;
          return cached;
        })
        .catch((error: unknown) => {
          if (cached)
            return {
              ...cached,
              stale: true,
              error: error instanceof Error ? error.message : "Falha ao atualizar ClickUp",
            };
          throw error;
        })
        .finally(() => {
          inflight = null;
        });
    return inflight;
  }

  async function team(): Promise<TeamSnapshot> {
    if (teamCached && Date.now() < teamValidUntil) return teamCached;
    if (!teamInflight)
      teamInflight = workspace()
        .then((raw) => {
          teamCached = buildTeamSnapshot(raw, config.source);
          teamValidUntil = Date.now() + config.ttl;
          return teamCached;
        })
        .catch((error: unknown) => {
          if (teamCached)
            return {
              ...teamCached,
              stale: true,
              error: error instanceof Error ? error.message : "Falha ao atualizar a equipe",
            };
          throw error;
        })
        .finally(() => {
          teamInflight = null;
        });
    return teamInflight;
  }

  async function clients(): Promise<ClientsSnapshot> {
    if (clientsCached && Date.now() < clientsValidUntil) return clientsCached;
    if (!clientsInflight)
      clientsInflight = workspace()
        .then((raw) => {
          clientsCached = buildClientsSnapshot(raw, config.source);
          clientsValidUntil = Date.now() + config.ttl;
          return clientsCached;
        })
        .catch((error: unknown) => {
          if (clientsCached)
            return {
              ...clientsCached,
              stale: true,
              error: error instanceof Error ? error.message : "Falha ao atualizar clientes",
            };
          throw error;
        })
        .finally(() => {
          clientsInflight = null;
        });
    return clientsInflight;
  }

  app.get("/api/dashboard", async (_request, response) => {
    try {
      response.json(await dashboard());
    } catch (error) {
      response
        .status(503)
        .json({ error: error instanceof Error ? error.message : "Falha ao carregar dados" });
    }
  });
  app.get("/api/team", async (_request, response) => {
    try {
      response.json(await team());
    } catch (error) {
      response.status(503).json({
        error: error instanceof Error ? error.message : "Falha ao carregar equipe",
      });
    }
  });
  app.get("/api/clients", async (_request, response) => {
    try {
      response.json(await clients());
    } catch (error) {
      response.status(503).json({
        error: error instanceof Error ? error.message : "Falha ao carregar clientes",
      });
    }
  });
  app.get("/api/works/:id", async (request, response) => {
    try {
      const work = (await dashboard()).works.find((item) => item.id === request.params.id);
      if (!work) {
        response.status(404).json({ error: "Obra não encontrada" });
        return;
      }
      response.json(work);
    } catch (error) {
      response
        .status(503)
        .json({ error: error instanceof Error ? error.message : "Falha ao carregar dados" });
    }
  });
  const webDist = fileURLToPath(new URL("../../web/dist/", import.meta.url));
  if (existsSync(path.join(webDist, "index.html"))) {
    app.use(express.static(webDist));
    app.use((request, response, next) => {
      if (request.method === "GET" && !request.path.startsWith("/api/"))
        response.sendFile(path.join(webDist, "index.html"));
      else next();
    });
  }
  return app;
}
