export type Config = {
  port: number;
  source: "mock" | "clickup";
  origin: string;
  ttl: number;
  token: string;
  workspaceId: string;
  spaceId: string;
  appUser: string;
  appPassword: string;
  localPreview: boolean;
};

export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  if (env.DATA_SOURCE && env.DATA_SOURCE !== "mock" && env.DATA_SOURCE !== "clickup")
    throw new Error("DATA_SOURCE deve ser mock ou clickup");
  const source = env.DATA_SOURCE === "clickup" ? "clickup" : "mock";
  const config: Config = {
    port: Number(env.PORT || 3001),
    source,
    origin: env.CORS_ORIGIN || "http://localhost:5173",
    ttl: Number(env.CACHE_TTL_MS || 60_000),
    token: env.CLICKUP_TOKEN || "",
    workspaceId: env.CLICKUP_WORKSPACE_ID || "",
    spaceId: env.CLICKUP_SPACE_ID || "",
    appUser: env.APP_USER || "",
    appPassword: env.APP_PASSWORD || "",
    localPreview: env.LOCAL_PREVIEW === "true",
  };
  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535)
    throw new Error("PORT inválida");
  if (!Number.isFinite(config.ttl) || config.ttl < 5_000)
    throw new Error("CACHE_TTL_MS deve ser >= 5000");
  if (
    source === "clickup" &&
    (!config.token || !/^\d+$/.test(config.workspaceId) || !/^\d+$/.test(config.spaceId))
  ) {
    throw new Error(
      "Configure CLICKUP_TOKEN, CLICKUP_WORKSPACE_ID e CLICKUP_SPACE_ID da IBS para DATA_SOURCE=clickup",
    );
  }
  if (source === "clickup" && !config.localPreview && (!config.appUser || !config.appPassword))
    throw new Error("Configure APP_USER e APP_PASSWORD para proteger a central da IBS");
  return config;
}
