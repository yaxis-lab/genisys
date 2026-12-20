import { contextBridge, ipcRenderer } from "electron";

interface Runtime {
  apiBaseUrl: string;
  apiToken: string;
  platform: string;
}

contextBridge.exposeInMainWorld("genisys", {
  runtime: (): Promise<Runtime> => ipcRenderer.invoke("genisys:runtime"),
});
