import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Every Komodo Core prefix the panel talks to (reads, writes, execute,
// auth, terminal streams, update websockets, webhook listeners, docs and
// the served TS client). Forwarded verbatim so the panel is a drop-in
// front for an unmodified Core.
const KOMODO_PREFIXES = [
  "/auth",
  "/read",
  "/write",
  "/execute",
  "/user",
  "/terminal",
  "/ws",
  "/listener",
  "/supporter",
  "/version",
  "/docs",
  "/openapi.json",
  "/client",
  "/panel",
];

export default defineConfig({
  root: "web",
  plugins: [vue()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "web/src"),
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    assetsDir: "assets",
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Vue's runtime lives in its own chunk. Everything else (including
          // monaco and @xterm) is left to Rollup, so their lazy `import()`s
          // stay lazy AND Vite's preload helper stays in the entry chunk.
          //
          // Do NOT add a `node_modules/monaco-editor` rule here: Vite's
          // `vite/preload-helper` is reachable from monaco's module graph, so
          // such a rule swallows the helper into the monaco chunk and turns
          // the 3.9 MB chunk into a hard static import of the entry — it then
          // lands in `index.html` as a `modulepreload`. Letting Rollup decide
          // keeps monaco behind `import("monaco-editor")`.
          if (
            id.includes("node_modules/monaco-editor") ||
            id.includes("node_modules/@xterm")
          ) {
            return undefined;
          }
          if (
            id.includes("node_modules/vue/") ||
            id.includes("node_modules/vue-router/") ||
            id.includes("node_modules/@vue/")
          ) {
            return "vue";
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: Object.fromEntries(
      KOMODO_PREFIXES.map((prefix) => [
        prefix,
        {
          target:
            process.env.VITE_KOMODO_UPSTREAM || "http://127.0.0.1:9120",
          changeOrigin: true,
          ws: true,
        },
      ]),
    ),
  },
});
