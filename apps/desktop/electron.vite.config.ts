import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";

const root = fileURLToPath(new URL(".", import.meta.url));
const webPort = Number(process.env.DEV_WEB_PORT ?? 5173);

export default defineConfig(({ command }) => ({
  base: command === "build" ? "./" : "/",
  main: {
    plugins: [
      externalizeDepsPlugin({
        exclude: ["@better-auth/electron", "better-auth", "conf"],
      }),
    ],
    build: {
      outDir: "out/main",
      rollupOptions: {
        input: { index: fileURLToPath(new URL("electron/main.ts", import.meta.url)) },
        output: { entryFileNames: "index.js" },
      },
    },
  },
  preload: {
    plugins: [
      externalizeDepsPlugin({ exclude: ["@better-auth/electron"] }),
    ],
    build: {
      outDir: "out/preload",
      rollupOptions: {
        input: { index: fileURLToPath(new URL("electron/preload.ts", import.meta.url)) },
        output: { entryFileNames: "index.mjs" },
      },
    },
  },
  renderer: {
    root,
    server: { port: webPort, strictPort: true },
    resolve: { alias: { "@": root } },
    plugins: [
      tailwindcss(),
      tanstackRouter({ target: "react", autoCodeSplitting: true }),
      react(),
    ],
    build: {
      outDir: "out/renderer",
      emptyOutDir: true,
      rollupOptions: {
        input: fileURLToPath(new URL("index.html", import.meta.url)),
      },
    },
  },
}));
