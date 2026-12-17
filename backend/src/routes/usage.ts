import { Router } from "express";
import { buildUsageResponse } from "../services/usageService.js";
import type { ProcessedDataset } from "../types/usage.js";

export function createUsageRouter(dataset: ProcessedDataset): Router {
  const router = Router();

  router.get("/usage", (req, res) => {
    const requestedService = req.query.service;

    if (requestedService !== undefined) {
      if (typeof requestedService !== "string" || requestedService.trim() === "") {
        res.status(400).json({
          error: "Query parameter 'service' must be a non-empty string.",
          availableServices: dataset.services,
        });
        return;
      }

      const normalizedService = requestedService.trim().toLowerCase();
      if (!dataset.services.includes(normalizedService)) {
        res.status(400).json({
          error: `Unknown service '${requestedService}'.`,
          availableServices: dataset.services,
        });
        return;
      }

      res.json(buildUsageResponse(dataset, normalizedService));
      return;
    }

    res.json(buildUsageResponse(dataset));
  });

  return router;
}
