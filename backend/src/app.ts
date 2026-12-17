import cors from "cors";
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { loadDataset } from "./data/loadDataset.js";
import { createUsageRouter } from "./routes/usage.js";
import type { ProcessedDataset } from "./types/usage.js";

export function createApp(dataset: ProcessedDataset = loadDataset()): Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
    }),
  );

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api", createUsageRouter(dataset));

  app.use((_req, res) => {
    res.status(404).json({ error: "Route not found." });
  });

  app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    console.error("[api] Unhandled request error:", error);
    res.status(500).json({ error: "Internal server error." });
  });

  return app;
}
