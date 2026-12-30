import { app } from "electron";
import type { BetterAuthClientPlugin } from "better-auth";
import { createAuthClient } from "better-auth/client";
import { electronClient } from "@better-auth/electron/client";
import { storage } from "@better-auth/electron/storage";

export const SCHEME = "com.defaultlayer.keppler";

const apiUrl =
  process.env.PORTAL_API_URL ??
  (app.isPackaged ? "https://api-portal.defaultlayer.io" : "http://localhost:8000");

const webUrl =
  process.env.PORTAL_WEB_URL ??
  (app.isPackaged ? "https://keppler.defaultlayer.io" : "http://localhost:3000");

const electronPlugin = electronClient({
  signInURL: `${webUrl}/auth`,
  protocol: { scheme: SCHEME },
  clientID: "electron",
  storage: storage(),
}) as unknown as BetterAuthClientPlugin;

export const WEB_URL = webUrl;

export const authClient = createAuthClient({
  baseURL: apiUrl,
  plugins: [electronPlugin],
});
