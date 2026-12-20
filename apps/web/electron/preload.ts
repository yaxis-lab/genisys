import { contextBridge } from "electron";

function argument(name: string) {
  const prefix = `--${name}=`;
  const found = process.argv.find((value) => value.startsWith(prefix));

  return found ? found.slice(prefix.length) : "";
}

contextBridge.exposeInMainWorld("genisys", {
  apiBaseUrl: argument("api-url"),
  apiToken: argument("api-token"),
  platform: process.platform,
});
