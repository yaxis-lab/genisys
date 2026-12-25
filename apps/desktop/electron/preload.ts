import { contextBridge, ipcRenderer } from "electron";

interface Runtime {
  apiBaseUrl: string;
  apiToken: string;
  platform: string;
}

contextBridge.exposeInMainWorld("keppler", {
  runtime: (): Promise<Runtime> => ipcRenderer.invoke("keppler:runtime"),
});
