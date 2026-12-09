import { Database } from "bun:sqlite";
import { existsSync } from "node:fs";
import app from "@/api/app";
import { env } from "@/env";

const dbFile = env.DB_FILE_NAME;

if (!existsSync(dbFile)) {
  new Database(dbFile).close();
  console.log(`created ${dbFile}`);
}

const server = Bun.serve({
  port: env.PORT,
  fetch: app.fetch,
});

console.log(`server started on ${server.url}`);
