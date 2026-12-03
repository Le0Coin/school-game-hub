import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Cursor/Vercel publish expects a top-level `public` output directory.
  build: {
    outDir: path.resolve(rootDir, "../public"),
    emptyOutDir: true,
  },
  server: {
    port: 5174,
    proxy: {
      "/api": "http://127.0.0.1:3847",
      "/socket.io": {
        target: "http://127.0.0.1:3847",
        ws: true,
      },
    },
  },
});
