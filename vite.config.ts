import path from "node:path";
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { BRAND } from "./shared/brand";

/**
 * Local dev plugin so `npm run dev` serves Vercel-style `/api/*.ts` handlers
 * directly without needing `vercel dev` (avoids Windows symlink EPERM issues).
 * Production deploys on Vercel still use `/api/*.ts` natively.
 */
function localVercelApiPlugin(): Plugin {
  return {
    name: "local-vercel-api",
    configureServer(server) {
      // Load all env vars (including non-VITE_ secrets) from .env.local / .env
      const env = loadEnv(server.config.mode, process.cwd(), "");
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = value;
        }
      }

      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const urlStr = req.url ?? "";
        if (!urlStr.startsWith("/api/")) return next();

        const parsed = new URL(urlStr, "http://localhost");
        const routeName = parsed.pathname.replace(/^\/api\//, "").replace(/\/$/, "");
        if (!routeName || routeName.startsWith("_")) return next();

        const handlerPath = path.resolve(process.cwd(), "api", "_handlers", `${routeName}.ts`);
        const directPath = path.resolve(process.cwd(), "api", `${routeName}.ts`);
        const filePath = fs.existsSync(handlerPath) ? handlerPath : directPath;
        if (!fs.existsSync(filePath)) return next();

        try {
          // Read body for POST/PUT/PATCH requests
          let body: unknown = undefined;
          if (req.method && !["GET", "HEAD"].includes(req.method.toUpperCase())) {
            const chunks: Buffer[] = [];
            for await (const chunk of req) {
              chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            }
            const raw = Buffer.concat(chunks).toString("utf8");
            if (raw) {
              try {
                body = JSON.parse(raw);
              } catch {
                body = raw;
              }
            }
          }

          const query: Record<string, string> = {};
          parsed.searchParams.forEach((v, k) => {
            query[k] = v;
          });

          const vercelReq = Object.assign(req, { query, body });
          const vercelRes = Object.assign(res, {
            status(code: number) {
              res.statusCode = code;
              return vercelRes;
            },
            json(data: unknown) {
              if (!res.headersSent) {
                res.setHeader("Content-Type", "application/json; charset=utf-8");
              }
              res.end(JSON.stringify(data));
              return vercelRes;
            },
            send(data: unknown) {
              if (typeof data === "object" && data !== null && !Buffer.isBuffer(data)) {
                return vercelRes.json(data);
              }
              res.end(data as string | Buffer);
              return vercelRes;
            }
          });

          const mod = await server.ssrLoadModule(filePath);
          const handler = mod.default;
          if (typeof handler !== "function") {
            vercelRes.status(500).json({ error: `No default export in api/${routeName}.ts` });
            return;
          }

          await handler(vercelReq, vercelRes);
        } catch (err) {
          console.error(`[local-api] Error in /api/${routeName}:`, err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.end(
              JSON.stringify({
                ok: false,
                error: err instanceof Error ? err.message : "Local API error"
              })
            );
          }
        }
      });
    }
  };
}

export default defineConfig({
  plugins: [
    react(),
    localVercelApiPlugin(),
    {
      name: "brand-title",
      transformIndexHtml(html) {
        return html.replace(/<title>.*?<\/title>/, `<title>${BRAND.pageTitle}</title>`);
      }
    },
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: BRAND.name,
        short_name: BRAND.shortName,
        description: "Documents, forms and steps for Sri Lankan government services.",
        theme_color: "#233D7B",
        background_color: "#F5EBDD",
        display: "standalone",
        start_url: "/",
        icons: [
          { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@shared": path.resolve(__dirname, "./shared")
    }
  }
});
