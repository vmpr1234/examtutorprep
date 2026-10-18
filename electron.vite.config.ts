import { resolve } from "node:path";
import { defineConfig } from "electron-vite";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The dev server injects an inline React Refresh preamble, so only relax
// script-src while serving. Production builds keep the strict CSP.
function devCsp(): Plugin {
  return {
    name: "dev-csp",
    apply: "serve",
    transformIndexHtml: (html) =>
      html
        .replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
        .replace("connect-src 'self'", "connect-src 'self' ws://localhost:*"),
  };
}

export default defineConfig({
  main: {
    build: {
      externalizeDeps: true,
      rollupOptions: { input: { index: resolve(__dirname, "electron/main.ts") } },
    },
  },
  preload: {
    build: {
      externalizeDeps: true,
      rollupOptions: { input: { index: resolve(__dirname, "electron/preload.ts") } },
    },
  },
  renderer: {
    root: ".",
    plugins: [react(), tailwindcss(), devCsp()],
    build: {
      rollupOptions: { input: { index: resolve(__dirname, "index.html") } },
    },
  },
});
