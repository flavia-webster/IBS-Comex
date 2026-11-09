import "dotenv/config";
import { readConfig } from "./config.js";
import { createApp } from "./app.js";

const config = readConfig();
createApp(config).listen(config.port, () =>
  console.log(`IBS API: http://localhost:${config.port} (${config.source})`),
);
