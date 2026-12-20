import { Database } from "bun:sqlite";
import { existsSync, statSync } from "node:fs";
import { join, normalize, resolve, sep } from "node:path";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import app from "@/api/app";
import db from "@/db";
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

const migrationsDir = process.env.MIGRATIONS_DIR;

if (migrationsDir) {
  migrate(db, { migrationsFolder: migrationsDir });
  console.log(`applied migrations from ${migrationsDir}`);
}

const rendererDir = process.env.RENDERER_DIR ? resolve(process.env.RENDERER_DIR) : null;

function inside(base: string, target: string) {
  return target === base || target.startsWith(base + sep);
}

function rendererResponse(request: Request) {
  if (!rendererDir) {
    return null;
  }

  const url = new URL(request.url);

  if (url.pathname.startsWith("/api") || url.pathname === "/health") {
    return null;
  }

  const relative = normalize(decodeURIComponent(url.pathname)).replace(/^([.][.][/\\])+/, "");
  const file = join(rendererDir, relative);

  if (inside(rendererDir, file) && existsSync(file) && statSync(file).isFile()) {
    return new Response(Bun.file(file));
  }

  if (/\.[a-z0-9]+$/i.test(url.pathname)) {
    return new Response("Not found", { status: 404 });
  }

  return new Response(Bun.file(join(rendererDir, "index.html")), {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

const server = Bun.serve({
  port: env.PORT,
  hostname: HOST,
  idleTimeout: 255,
  fetch: (request, bunServer) => rendererResponse(request) ?? app.fetch(request, bunServer),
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
