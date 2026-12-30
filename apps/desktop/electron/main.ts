import { randomBytes } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import "./lib/app-identity";
import { ensureAgent, stopAgent, type AgentRuntime, type ManagedAgent } from "./agent-manager";
import { authClient, WEB_URL } from "./lib/auth-client";

const READY = /API_READY port=(\d+)/;
const AUTH_STATE = Symbol.for("better-auth:electron");
const here = fileURLToPath(new URL(".", import.meta.url));

authClient.setupMain({ csp: app.isPackaged, scheme: true, bridges: true });

let runtime: AgentRuntime | null = null;
let managed: ManagedAgent | null = null;

function projectRoot() {
  return join(app.getAppPath(), "..", "..");
}

function appIcon() {
  return app.isPackaged
    ? join(process.resourcesPath, "icon.png")
    : join(here, "..", "..", "build", "icon.png");
}

function readEnvFile(dir: string) {
  const file = join(dir, ".env");

  if (!existsSync(file)) {
    return {};
  }

  const values: Record<string, string> = {};

  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);

    if (!match || match[1] === undefined || match[2] === undefined) {
      continue;
    }

    values[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }

  return values;
}

function startDevApi(token: string): Promise<{ child: ChildProcess; apiBaseUrl: string }> {
  const cwd = projectRoot();

  const env: NodeJS.ProcessEnv = {
    ...readEnvFile(cwd),
    ...process.env,
    PORT: "0",
    API_TOKEN: token,
  };

  const child = spawn("bun", [join(cwd, "src", "index.ts")], {
    cwd,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  return new Promise((resolve, reject) => {
    let stdout = "";
    let stderr = "";

    const timer = setTimeout(() => {
      reject(new Error("The local API did not start within 30 seconds."));
    }, 30_000);

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
      process.stdout.write(chunk);

      const match = stdout.match(READY);

      if (!match || match[1] === undefined) {
        return;
      }

      clearTimeout(timer);
      resolve({ child, apiBaseUrl: `http://127.0.0.1:${match[1]}` });
    });

    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
      process.stderr.write(chunk);
    });

    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });

    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(stderr.trim() || `The local API exited with code ${code}.`));
    });
  });
}

async function ensureApi(): Promise<ManagedAgent> {
  if (app.isPackaged) {
    return ensureAgent();
  }

  const token = randomBytes(24).toString("hex");
  const child = await startDevApi(token);

  return {
    runtime: {
      apiBaseUrl: child.apiBaseUrl,
      apiToken: token,
      pid: child.child.pid ?? 0,
    },
    child: child.child,
  };
}

async function createWindow(baseUrl: string) {
  const devUrl = process.env.ELECTRON_RENDERER_URL;

  const icon = appIcon();

  const window = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 600,
    icon: existsSync(icon) ? icon : undefined,
    show: false,
    backgroundColor: "#0a0a0a",
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
    webPreferences: {
      preload: join(here, "../preload/index.mjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  window.once("ready-to-show", () => window.show());

  window.webContents.on("did-finish-load", () => {
    console.log(`renderer loaded: ${window.webContents.getURL()}`);
  });

  window.webContents.on("did-fail-load", (_event, code, description) => {
    console.error(`renderer failed to load (${code}): ${description}`);
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);

    return { action: "deny" };
  });

  if (app.isPackaged) {
    await window.loadFile(join(app.getAppPath(), "out/renderer/index.html"));
  } else {
    await window.loadURL(devUrl ?? `${baseUrl}/`);
  }

  return window;
}

app.whenReady().then(async () => {
  const icon = appIcon();

  if (process.platform === "darwin" && existsSync(icon)) {
    app.dock?.setIcon(icon);
  }

  ipcMain.handle("keppler:session-token", async () => {
    try {
      const { data } = await authClient.getSession();

      return data?.session?.token ?? null;
    } catch {
      return null;
    }
  });

  ipcMain.handle("kepler:auth-cancel", () => {
    const pending = (
      globalThis as unknown as Record<symbol, Map<string, string> | undefined>
    )[AUTH_STATE];
    const cancelled = (pending?.size ?? 0) > 0;

    pending?.clear();

    return { cancelled };
  });

  ipcMain.handle("keppler:runtime", () => ({
    apiBaseUrl: runtime?.apiBaseUrl ?? "",
    apiToken: runtime?.apiToken ?? "",
    portalWebUrl: WEB_URL,
    platform: process.platform,
  }));

  try {
    managed = await ensureApi();
    runtime = managed.runtime;

    await createWindow(runtime.apiBaseUrl);
  } catch (error) {
    if (managed) {
      stopAgent(managed);
    }

    dialog.showErrorBox(
      "Keppler could not start",
      `${error instanceof Error ? error.message : String(error)}\n\nIf this is a fresh Mac, run the Keppler setup installer.`,
    );

    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0 && runtime) {
    void createWindow(runtime.apiBaseUrl);
  }
});

app.on("window-all-closed", () => {
  app.quit();
});

app.on("before-quit", () => {
  if (managed) {
    stopAgent(managed);
  }
});
