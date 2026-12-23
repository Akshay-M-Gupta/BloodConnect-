import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth.js";
import overviewRoutes from "./routes/overview.js";
import requestRoutes from "./routes/requests.js";
import donorRoutes from "./routes/donor.js";
import inventoryRoutes from "./routes/inventory.js";
import adminRoutes from "./routes/admin.js";
import simulationRoutes from "./routes/simulation.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  const allowedOrigins = [
    process.env.CLIENT_URL,
    process.env.URL,
    process.env.DEPLOY_PRIME_URL,
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5000",
  ].filter(Boolean) as string[];

  app.use(
    cors({
      origin: (origin, callback) => {
        if (
          !origin ||
          allowedOrigins.includes(origin) ||
          origin.endsWith(".netlify.app")
        ) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(cookieParser());

  // Normalize Netlify Function paths:
  // /.netlify/functions/api/overview -> /api/overview
  // /overview (via /:splat redirect) -> /api/overview
  app.use((req, _res, next) => {
    const fnPrefix = "/.netlify/functions/api";
    if (req.url.startsWith(fnPrefix)) {
      const rest = req.url.slice(fnPrefix.length) || "/";
      req.url = rest.startsWith("/api") ? rest : `/api${rest === "/" ? "" : rest}`;
    } else if (
      (process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME) &&
      !req.url.startsWith("/api")
    ) {
      req.url = `/api${req.url === "/" ? "" : req.url}`;
    }
    next();
  });

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      stack: "MERN (MongoDB + Express + React + Node)",
      platform: process.env.NETLIFY ? "netlify" : "node",
      mongoConfigured: Boolean(process.env.MONGODB_URI?.trim()),
    });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/overview", overviewRoutes);
  app.use("/api/requests", requestRoutes);
  app.use("/api/donor", donorRoutes);
  app.use("/api/inventory", inventoryRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/simulation", simulationRoutes);

  // Serve built React client only in standalone Node mode (Netlify CDN serves client/dist directly)
  if (!process.env.NETLIFY && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const clientDist = path.resolve(__dirname, "../../client/dist");
    if (fs.existsSync(clientDist)) {
      app.use(express.static(clientDist));
      app.get(/^(?!\/api).*/, (_req, res) => {
        res.sendFile(path.join(clientDist, "index.html"));
      });
    }
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("MONGODB_URI") ? 503 : 500;
    console.error("API error:", err);
    res.status(status).json({ error: message });
  });

  return app;
}
