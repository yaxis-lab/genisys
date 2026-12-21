import { randomBytes } from "node:crypto";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const webRoot = join(root, "apps", "desktop");
const token = randomBytes(24).toString("hex");

function freePort(): number {
  const probe = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: () => new Response(null),
  });
  const port = probe.port!;
  probe.stop(true);
  return port;
}

const apiPort = freePort();

const api = Bun.spawn({
  cmd: [process.execPath, "--watch", "src/index.ts"],
  cwd: root,
  env: { ...process.env, PORT: String(apiPort), API_TOKEN: token },
  stdout: "pipe",
  stderr: "inherit",
});

const decoder = new TextDecoder();
let buffer = "";
let announced = false;
let resolvePort: (port: number) => void = () => {};

const portReady = new Promise<number>((resolve) => {
  resolvePort = resolve;
});

void (async () => {
  for await (const chunk of api.stdout) {
    const text = decoder.decode(chunk);
    process.stdout.write(text);
    buffer += text;

    const match = buffer.match(/API_READY port=(\d+)/);
    if (!match) continue;

    if (announced) {
      console.log(`api reloaded on port ${match[1]}`);
      continue;
    }

    announced = true;
    resolvePort(Number(match[1]));
  }
})();

await Promise.race([
  portReady,
  api.exited.then((code) => {
    throw new Error(`api exited with code ${code} before announcing a port`);
  }),
]);

const web = Bun.spawn({
  cmd: [process.execPath, join(webRoot, "node_modules", "vite", "bin", "vite.js")],
  cwd: webRoot,
  env: {
    ...process.env,
    DEV_API_PORT: String(apiPort),
    API_TOKEN: token,
  },
  stdout: "inherit",
  stderr: "inherit",
});

console.log(`api  http://127.0.0.1:${apiPort} (watch, proxied at /api)`);
console.log("web  http://localhost:5173");

const stop = () => {
  api.kill();
  web.kill();
};

process.on("SIGINT", () => {
  stop();
  process.exit(0);
});
process.on("SIGTERM", () => {
  stop();
  process.exit(0);
});

void web.exited.then(() => {
  stop();
  process.exit(0);
});
void api.exited.then(() => {
  stop();
  process.exit(0);
});
