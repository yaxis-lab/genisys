import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      outDir: "out/main",
      rollupOptions: {
        input: { index: fileURLToPath(new URL("electron/main.ts", import.meta.url)) },
        output: { entryFileNames: "index.js" },
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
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
    base: "/",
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
});
