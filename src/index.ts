import { Database } from "bun:sqlite";
import { existsSync } from "node:fs";
import app from "@/api/app";
import { env } from "@/env";
import {
  HOST,
  READY_SENTINEL,
  RUNTIME_FILE,
  apiToken,
  apiTokenGenerated,
  clearRuntime,
  publishRuntime,
} from "@/runtime";

const dbFile = env.DB_FILE_NAME;

if (!existsSync(dbFile)) {
  new Database(dbFile).close();
  console.log(`created ${dbFile}`);
}

const server = Bun.serve({
  port: env.PORT,
  hostname: HOST,
  fetch: app.fetch,
  idleTimeout: 255,
});

const runtime = publishRuntime(server.port!);

process.on("exit", clearRuntime);
process.on("SIGINT", () => {
  clearRuntime();
  process.exit(0);
});
process.on("SIGTERM", () => {
  clearRuntime();
  process.exit(0);
});

console.log(`listening on ${runtime.url}`);
console.log(`runtime file: ${RUNTIME_FILE}`);

if (apiTokenGenerated) {
  console.log(`api token: ${apiToken}`);
}

process.stdout.write(`${READY_SENTINEL}${server.port}\n`);
