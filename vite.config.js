import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REFRESH_SCRIPT = path.resolve(__dirname, "scripts/refresh_live.py");
const CORE_JSON = path.resolve(__dirname, "public/data/snooker_core.json");

function wstRefreshPlugin() {
  return {
    name: "wst-refresh-api",
    configureServer(server) {
      server.middlewares.use("/api/refresh", (req, res) => {
        execFile("python3", [REFRESH_SCRIPT], { timeout: 45000 }, (err, stdout, stderr) => {
          if (err) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: err.message, stderr }));
            return;
          }
          try {
            const fresh = fs.readFileSync(CORE_JSON, "utf-8");
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(fresh);
          } catch (readErr) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: readErr.message }));
          }
        });
      });
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), wstRefreshPlugin()],
  server: {
    port: 5173,
    host: "127.0.0.1",
  },
});
