import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { defineConfig } from "vite";

const webPort = Number(process.env.DEV_WEB_PORT ?? 5173);
const apiPort = process.env.DEV_API_PORT ?? "8000";
const apiToken = process.env.API_TOKEN ?? "";

export default defineConfig({
  base: "./",
  plugins: [
    tailwindcss(),
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
    }),
    react(),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  server: {
    port: webPort,
    strictPort: true,
    proxy: {
      "/api": {
        target: `http://127.0.0.1:${apiPort}`,
        changeOrigin: false,
        headers: apiToken ? { "x-api-token": apiToken } : undefined,
      },
    },
  },
});
