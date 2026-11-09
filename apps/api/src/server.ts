import "dotenv/config";
import { readConfig } from "./config.js";
import { createApp } from "./app.js";

const config = readConfig();
createApp(config).listen(config.port, config.localPreview ? "127.0.0.1" : "0.0.0.0", () =>
  console.log(`IBS API: http://localhost:${config.port} (${config.source})`),
);
