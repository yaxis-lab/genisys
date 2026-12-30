import { contextBridge, ipcRenderer } from "electron";
import { setupRenderer } from "@better-auth/electron/preload";


interface Runtime {
  apiBaseUrl: string;
  apiToken: string;
  platform: string;
}

setupRenderer();

contextBridge.exposeInMainWorld("keppler", {
  runtime: (): Promise<Runtime> => ipcRenderer.invoke("keppler:runtime"),
  cancelAuth: (): Promise<{ cancelled: boolean }> =>
    ipcRenderer.invoke("kepler:auth-cancel"),
  sessionToken: (): Promise<string | null> =>
    ipcRenderer.invoke("keppler:session-token"),
});
