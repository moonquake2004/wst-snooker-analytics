import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const REFRESH_SCRIPT = "/Users/waterfly/gemini工作区/snooker-analytics/scripts/refresh_live.py";
const DATA_JSON = "/Users/waterfly/gemini工作区/snooker-analytics/public/data/snooker_data.json";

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
            const fresh = fs.readFileSync(path.resolve(DATA_JSON), "utf-8");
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
