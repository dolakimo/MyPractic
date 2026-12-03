import { defineConfig } from "vite";
import path from "node:path";
import { fileURLToPath } from "node:url";

const folder = path.dirname(fileURLToPath(import.meta.url));

// в разработке vite сам открывает страницы, а запросы /api уходят на server.mjs
export default defineConfig({
  server: {
    open: true,
    proxy: {
      "/api": "http://localhost:3001"
    }
  },
  build: {
    rollupOptions: {
      input: {
        index: path.resolve(folder, "index.html"),
        live: path.resolve(folder, "live.html"),
        serial: path.resolve(folder, "serial.html"),
        news: path.resolve(folder, "news.html"),
        soc: path.resolve(folder, "soc.html"),
        title: path.resolve(folder, "title.html"),
        admin: path.resolve(folder, "admin.html")
      }
    }
  }
});
